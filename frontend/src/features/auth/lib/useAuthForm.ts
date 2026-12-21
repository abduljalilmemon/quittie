"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";

import type { FieldErrors } from "../types";
import { hasErrors } from "./validation";

// Shared state for the login and signup forms: values, errors and submit.
export function useAuthForm<T extends Record<string, string>>(
  initial: T,
  validate: (values: T) => FieldErrors<T>,
  onValid: (values: T) => void | Promise<void>,
) {
  const [values, setValues] = useState<T>(initial);
  const [errors, setErrors] = useState<FieldErrors<T>>({});
  const [pending, setPending] = useState(false);

  // Props to spread on a FormField: <FormField {...field("email")} />
  const field = (name: keyof T & string) => ({
    name,
    value: values[name],
    error: errors[name],
    onChange: (e: ChangeEvent<HTMLInputElement>) => {
      setValues((v) => ({ ...v, [name]: e.target.value }));
      setErrors((err) => ({ ...err, [name]: undefined }));
    },
  });

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const found = validate(values);
    setErrors(found);
    if (hasErrors(found)) return;
    setPending(true);
    try {
      await onValid(values);
    } finally {
      setPending(false);
    }
  };

  return { values, errors, pending, field, onSubmit };
}
