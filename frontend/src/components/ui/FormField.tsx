import { useId, type InputHTMLAttributes } from "react";

import { cn } from "@/lib/cn";

type Props = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  error?: string;
  hint?: string;
};

// A labelled input with an optional hint and error message.
export function FormField({ label, error, hint, className, id, ...inputProps }: Props) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const messageId = `${inputId}-message`;
  const message = error ?? hint;

  return (
    <div className="space-y-1.5">
      <label htmlFor={inputId} className="block text-sm font-medium">
        {label}
      </label>
      <input
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={message ? messageId : undefined}
        className={cn(
          "block w-full rounded-lg border px-3.5 py-2.5 text-base outline-none transition-colors placeholder:text-muted/70 focus:ring-2",
          error
            ? "border-danger focus:ring-danger/20"
            : "border-line focus:border-brand focus:ring-brand/20",
          className,
        )}
        {...inputProps}
      />
      {message ? (
        <p id={messageId} className={cn("text-sm", error ? "text-danger" : "text-muted")}>
          {message}
        </p>
      ) : null}
    </div>
  );
}
