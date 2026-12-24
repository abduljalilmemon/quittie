"use client";

import { useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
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
import { getMe, updateMe } from "@/features/profile/api";
import type { Me, MeUpdate } from "@/features/profile/types";
import { ApiError } from "@/lib/api";
import { config } from "@/lib/config";
import { ME, personById } from "@/lib/demo/data";
import { getSupabase } from "@/lib/supabase";

type AppSessionValue = {
  /** null while GET /me is loading or after it failed. */
  me: Me | null;
  saveMe: (update: MeUpdate) => Promise<void>;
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

// Without the Supabase settings: the demo user, and changes stay in memory.
function DemoSession({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me>(() => {
    const { id, name, email, paypalMe } = personById(ME);
    return { id, name, email, paypalMe: paypalMe ?? null };
  });
  const value = useMemo(
    () => ({ me, saveMe: async (update: MeUpdate) => setMe((m) => ({ ...m, ...update })) }),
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
  const expired = useRef(false);

  useEffect(() => {
    const { data } = getSupabase().auth.onAuthStateChange((_event, session) =>
      setUserId(session?.user.id ?? null),
    );
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (userId) expired.current = false;
    if (userId === null) router.replace(expired.current ? "/login?expired=1" : "/login");
  }, [userId, router]);

  // 401: the backend refuses this login, so end it. Other errors (503, offline) keep it.
  const endIfRefused = useCallback((err: unknown) => {
    if (!(err instanceof ApiError) || err.status !== 401) return;
    expired.current = true;
    void logOut();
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
        endIfRefused(err);
        setError(err instanceof ApiError ? err.message : "Something went wrong.");
      },
    );
    return () => {
      current = false;
    };
  }, [userId, attempt, endIfRefused]);

  // Never show the previous user's data after an account switch in another tab.
  const currentMe = me?.id === userId ? me : null;
  const value = useMemo(
    () => ({
      me: currentMe,
      saveMe: async (update: MeUpdate) => {
        try {
          setMe(await updateMe(update));
        } catch (err) {
          endIfRefused(err);
          throw err;
        }
      },
    }),
    [currentMe, endIfRefused],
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
