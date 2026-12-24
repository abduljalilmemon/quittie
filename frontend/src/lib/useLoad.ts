"use client";

import { useCallback, useEffect, useState } from "react";

import { FormError } from "./useForm";

/**
 * Loads data when the component opens. `load` must be stable (a module function or
 * useCallback). `setData` replaces the data, for example with the answer to a PATCH.
 */
export function useLoad<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<FormError | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    load().then(
      (loaded) => {
        if (!current) return;
        setData(loaded);
        setError(null);
      },
      (err) => {
        if (current) setError(err instanceof FormError ? err : new FormError("Something went wrong."));
      },
    );
    return () => {
      current = false;
    };
  }, [load, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { data, error, retry, setData };
}
