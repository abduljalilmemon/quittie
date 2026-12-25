import { useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";

import { messageOf } from "@/lib/errors";

import { finishEmailLink } from "./api";

type LinkState = { status: "none" } | { status: "working" } | { status: "done" } | { status: "failed"; message: string };

/**
 * For screens that an email link opens (auth/confirm, reset-password): turns the link's
 * one-time ?code= into a login. "none" when the screen was opened without a link.
 */
export function useEmailLink(): LinkState {
  const params = useLocalSearchParams<{ code?: string; error_description?: string }>();
  const [state, setState] = useState<LinkState>(() =>
    params.error_description
      ? { status: "failed", message: "This link has expired or was already used. Ask for a new one." }
      : params.code
        ? { status: "working" }
        : { status: "none" },
  );
  const started = useRef(false); // a code works only once

  useEffect(() => {
    const code = params.code;
    if (!code || params.error_description || started.current) return;
    started.current = true;
    finishEmailLink(code).then(
      () => setState({ status: "done" }),
      (error) => setState({ status: "failed", message: messageOf(error) }),
    );
  }, [params.code, params.error_description]);

  return state;
}
