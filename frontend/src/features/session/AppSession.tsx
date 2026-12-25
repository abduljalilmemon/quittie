"use client";

import { useRouter } from "next/navigation";
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { logOut } from "@/features/auth/api";
import {
  deleteBankAccount,
  deleteMe,
  getMe,
  putBankAccount,
  updateMe,
} from "@/features/profile/api";
import type { BankAccount, Me, MeUpdate } from "@/features/profile/types";
import { ApiError, setOnLoginRefused } from "@/lib/api";
import { config } from "@/lib/config";
import { ME, personById } from "@/lib/demo/data";
import { getSupabase } from "@/lib/supabase";
import { FormError } from "@/lib/useForm";

type AppSessionValue = {
  /** null while GET /me is loading or after it failed. */
  me: Me | null;
  saveMe: (update: MeUpdate) => Promise<void>;
  saveBankAccount: (account: BankAccount) => Promise<void>;
  removeBankAccount: () => Promise<void>;
  /** Deletes the account for good, then goes to /login. */
  deleteAccount: () => Promise<void>;
};

const AppSessionContext = createContext<AppSessionValue | null>(null);

export function useAppSession(): AppSessionValue {
  const value = useContext(AppSessionContext);
  if (!value) throw new Error("useAppSession needs <AppSession> around it");
  return value;
}

// Around every signed-in page: sends logged-out visitors to /login and loads GET /me once.
export function AppSession({ children }: { children: ReactNode }) {
  return config.authEnabled ? (
    <LiveSession>{children}</LiveSession>
  ) : (
    <DemoSession>{children}</DemoSession>
  );
}

const notInDemo = async () => {
  throw new FormError("This doesn't work in the demo.");
};

// Without the Supabase settings: the demo user, and changes stay in memory.
function DemoSession({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me>(() => {
    const { id, name, email, paypalMe } = personById(ME);
    return { id, name, email, paypalMe: paypalMe ?? null, bankAccount: null };
  });
  const value = useMemo(
    () => ({
      me,
      saveMe: async (update: MeUpdate) => setMe((m) => ({ ...m, ...update })),
      saveBankAccount: notInDemo,
      removeBankAccount: notInDemo,
      deleteAccount: notInDemo,
    }),
    [me],
  );
  return <AppSessionContext value={value}>{children}</AppSessionContext>;
}

function LiveSession({ children }: { children: ReactNode }) {
  const router = useRouter();
  // undefined: not known yet. null: logged out.
  const [userId, setUserId] = useState<string | null | undefined>(undefined);
  const [me, setMe] = useState<Me | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  // Why the login ended, for the message on /login. null: the user logged out.
  const ended = useRef<"expired" | "deleted" | null>(null);

  useEffect(() => {
    const { data } = getSupabase().auth.onAuthStateChange((_event, session) =>
      setUserId(session?.user.id ?? null),
    );
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (userId) ended.current = null;
    if (userId === null) router.replace(ended.current ? `/login?${ended.current}=1` : "/login");
  }, [userId, router]);

  // 401: the backend refuses this login, so end it. Other errors (503, offline) keep it.
  useEffect(() => {
    setOnLoginRefused(() => {
      ended.current ??= "expired";
      void logOut();
    });
    return () => setOnLoginRefused(null);
  }, []);

  useEffect(() => {
    if (!userId) return;
    let current = true;
    getMe().then(
      (loaded) => {
        if (!current) return;
        setMe(loaded);
        setError(null);
      },
      (err) => {
        if (!current) return;
        setError(err instanceof ApiError ? err.message : "Something went wrong.");
      },
    );
    return () => {
      current = false;
    };
  }, [userId, attempt]);

  // Never show the previous user's data after an account switch in another tab.
  const currentMe = me?.id === userId ? me : null;
  const value = useMemo(
    () => ({
      me: currentMe,
      saveMe: async (update: MeUpdate) => {
        setMe(await updateMe(update));
      },
      saveBankAccount: async (account: BankAccount) => {
        const bankAccount = await putBankAccount(account);
        setMe((m) => m && { ...m, bankAccount });
      },
      removeBankAccount: async () => {
        await deleteBankAccount();
        setMe((m) => m && { ...m, bankAccount: null });
      },
      deleteAccount: async () => {
        await deleteMe();
        ended.current = "deleted";
        setMe(null);
        await logOut();
      },
    }),
    [currentMe],
  );

  if (!userId) {
    return (
      <p role="status" className="flex flex-1 items-center justify-center p-8 text-sm text-muted">
        Loading…
      </p>
    );
  }
  return (
    <AppSessionContext value={value}>
      {error && !currentMe ? (
        <div className="fixed inset-x-3 top-3 z-30 mx-auto max-w-xl rounded-xl bg-ocean-950">
          <Alert tone="error">
            <span className="flex items-center justify-between gap-3">
              <span>Your profile could not be loaded. {error}</span>
              <Button type="button" variant="secondary" onClick={() => setAttempt((n) => n + 1)}>
                Retry
              </Button>
            </span>
          </Alert>
        </div>
      ) : null}
      {children}
    </AppSessionContext>
  );
}
