import { useCallback, useState } from "react";

import { messageOf } from "./errors";

/**
 * Runs an async action from a button: tracks `pending` and keeps the error message to show.
 * `run` resolves to true when the action worked.
 */
export function useAction<Args extends unknown[]>(action: (...args: Args) => Promise<unknown>) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = useCallback(
    async (...args: Args): Promise<boolean> => {
      setPending(true);
      setError(null);
      try {
        await action(...args);
        return true;
      } catch (caught) {
        setError(messageOf(caught));
        return false;
      } finally {
        setPending(false);
      }
    },
    [action],
  );

  return { run, pending, error, setError };
}
