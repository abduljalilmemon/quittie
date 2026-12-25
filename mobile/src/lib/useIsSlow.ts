import { useEffect, useState } from "react";

/**
 * True once `active` has lasted longer than `afterMs`. Used to say "waking up the server":
 * the free backend takes about a minute after 15 quiet minutes.
 */
export function useIsSlow(active: boolean, afterMs = 4_000): boolean {
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    if (!active) return;
    const timer = setTimeout(() => setSlow(true), afterMs);
    return () => {
      clearTimeout(timer);
      setSlow(false); // start from "not slow" the next time
    };
  }, [active, afterMs]);

  return active && slow;
}
