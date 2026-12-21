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
      <label htmlFor={inputId} className="block text-xs font-semibold tracking-[0.12em] text-muted uppercase">
        {label}
      </label>
      <input
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={message ? messageId : undefined}
        className={cn(
          "block w-full rounded-xl border bg-ocean-950/40 px-3.5 py-2.5 text-base text-ink outline-none transition-all placeholder:text-muted/60 focus:bg-ocean-950/60 focus:ring-2",
          error
            ? "border-danger/70 focus:ring-danger/30"
            : "border-line focus:border-neon focus:shadow-[0_0_18px_rgb(34_211_238/0.35)] focus:ring-neon/25",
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
