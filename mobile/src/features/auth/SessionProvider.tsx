import type { Session } from "@supabase/supabase-js";
import { useQueryClient } from "@tanstack/react-query";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";

import { setOnLoginRefused } from "@/api/client";
import { getSupabase } from "@/lib/supabase";

import { logOut } from "./api";

type SessionState = {
  /** False until the saved login has been read from the phone. */
  ready: boolean;
  session: Session | null;
};

const SessionContext = createContext<SessionState>({ ready: false, session: null });

/** Keeps the Supabase login in React state, so screens and route guards follow it. */
export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SessionState>({ ready: false, session: null });
  const queryClient = useQueryClient();
  const userId = useRef<string | null>(null);

  useEffect(() => {
    const auth = getSupabase().auth;
    const apply = (session: Session | null) => {
      const id = session?.user.id ?? null;
      // Another user (or none): drop everything loaded for the one before.
      if (id !== userId.current) queryClient.clear();
      userId.current = id;
      setState({ ready: true, session });
    };

    auth.getSession().then(({ data }) => apply(data.session));
    const { data } = auth.onAuthStateChange((_event, session) => apply(session));
    // The backend refused the token (e.g. the account was deleted): end the login here too.
    setOnLoginRefused(() => void logOut());

    return () => {
      data.subscription.unsubscribe();
      setOnLoginRefused(null);
    };
  }, [queryClient]);

  return <SessionContext.Provider value={state}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionState {
  return useContext(SessionContext);
}
