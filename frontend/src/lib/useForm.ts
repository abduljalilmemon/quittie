"use client";

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";

export type FieldErrors<T> = Partial<Record<keyof T, string>>;

/** Throw this from a submit handler to show a message (and per-field messages) in the form. */
export class FormError extends Error {
  constructor(
    message: string,
    readonly code: string = "error",
    readonly fields: Record<string, string> = {},
  ) {
    super(message);
    this.name = "FormError";
  }
}

export function hasErrors(errors: object): boolean {
  return Object.values(errors).some(Boolean);
}

// Shared form state: values, field errors, one form-level error, and submit.
export function useForm<T extends Record<string, string>>(
  initial: T,
  validate: (values: T) => FieldErrors<T>,
  onValid: (values: T) => void | Promise<void>,
) {
  const [values, setValues] = useState<T>(initial);
  const [errors, setErrors] = useState<FieldErrors<T>>({});
  const [formError, setFormError] = useState<FormError | null>(null);
  const [pending, setPending] = useState(false);
  const start = useRef(initial);

  // Next.js keeps a page's state when you leave it (cacheComponents). Clear the form then,
  // so a typed password isn't still there when somebody comes back to the page.
  useEffect(
    () => () => {
      setValues(start.current);
      setErrors({});
      setFormError(null);
    },
    [],
  );

  const set = (name: keyof T & string, value: string) => {
    setValues((v) => ({ ...v, [name]: value }));
    setErrors((err) => ({ ...err, [name]: undefined }));
  };

  // Props to spread on a FormField: <FormField {...field("email")} />
  const field = (name: keyof T & string) => ({
    name,
    value: values[name],
    error: errors[name],
    onChange: (e: ChangeEvent<HTMLInputElement>) => set(name, e.target.value),
  });

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (pending) return;
    const found = validate(values);
    setErrors(found);
    setFormError(null);
    if (hasErrors(found)) return;
    setPending(true);
    try {
      await onValid(values);
    } catch (err) {
      const error =
        err instanceof FormError ? err : new FormError("Something went wrong. Please try again.");
      setErrors(error.fields as FieldErrors<T>);
      setFormError(error);
    } finally {
      setPending(false);
    }
  };

  return { values, errors, formError, pending, field, set, onSubmit };
}
