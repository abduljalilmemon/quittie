import { useCallback, useState } from "react";

import type { Errors } from "./validation";

/** Field errors that go away as soon as the person edits that field. */
export function useFieldErrors<K extends string>() {
  const [errors, setErrors] = useState<Errors<K>>({});
  const clear = useCallback(
    (field: K) =>
      setErrors((current) => {
        if (current[field] === undefined) return current;
        const next = { ...current };
        delete next[field];
        return next;
      }),
    [],
  );
  return { errors, setErrors, clear };
}
