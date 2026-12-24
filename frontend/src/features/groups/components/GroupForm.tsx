"use client";

import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { checkName } from "@/lib/checkName";
import { cn } from "@/lib/cn";
import { useForm } from "@/lib/useForm";

import type { GroupInput } from "../types";

const EMOJIS = ["👥", "🏠", "✈️", "🍜", "⚽", "🎉", "🚗", "🛒"];

// Name and emoji of a group, for a new group and for editing one.
export function GroupForm({
  initial = { name: "", emoji: EMOJIS[0] },
  submitLabel,
  onSave,
  onCancel,
}: {
  initial?: GroupInput;
  submitLabel: string;
  onSave: (group: GroupInput) => Promise<void>;
  onCancel: () => void;
}) {
  const { values, errors, formError, pending, field, onSubmit } = useForm<GroupInput>(
    initial,
    ({ name }) => ({ name: checkName(name, "Enter a name for the group.") }),
    ({ name, emoji }) => onSave({ name: name.trim(), emoji }),
  );
  // A group can have an emoji that isn't in our list (set by another app).
  const emojis = EMOJIS.includes(initial.emoji) ? EMOJIS : [initial.emoji, ...EMOJIS];

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <FormField label="Group name" placeholder="Flat 4B" {...field("name")} />
      <fieldset>
        <legend className="text-xs font-semibold tracking-[0.12em] text-muted uppercase">Emoji</legend>
        <div className="mt-1.5 flex flex-wrap gap-2">
          {emojis.map((emoji) => (
            <label
              key={emoji}
              className={cn(
                "flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border text-xl has-focus-visible:outline-2 has-focus-visible:outline-neon",
                values.emoji === emoji ? "border-neon bg-cyan-300/20" : "border-line bg-ocean-950/40",
              )}
            >
              <input
                type="radio"
                className="sr-only"
                name="emoji"
                value={emoji}
                onChange={field("emoji").onChange}
                checked={values.emoji === emoji}
                aria-label={emoji}
              />
              <span aria-hidden>{emoji}</span>
            </label>
          ))}
        </div>
        {errors.emoji ? <p className="mt-1.5 text-sm text-danger">{errors.emoji}</p> : null}
      </fieldset>
      {formError ? <Alert tone="error">{formError.message}</Alert> : null}
      <div className="flex gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : submitLabel}
        </Button>
        <Button type="button" variant="secondary" disabled={pending} onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
