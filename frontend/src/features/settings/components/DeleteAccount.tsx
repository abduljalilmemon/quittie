"use client";

import { useEffect, useState } from "react";

import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { LoadState } from "@/components/ui/LoadState";
import { getGroups } from "@/features/groups/api";
import { useAppSession } from "@/features/session/AppSession";
import { config } from "@/lib/config";
import { formatSignedCents } from "@/lib/money";
import { useForm } from "@/lib/useForm";
import { useLoad } from "@/lib/useLoad";

export function DeleteAccount() {
  const [open, setOpen] = useState(false);
  // Next.js keeps this page's state when you leave it: ask again next time.
  useEffect(() => () => setOpen(false), []);

  return (
    <section className="rounded-2xl border border-rose-400/40 bg-rose-500/10 p-4 sm:p-6">
      <h2 className="font-display text-xs font-semibold tracking-[0.2em] text-rose-200 uppercase">
        Danger zone
      </h2>
      <p className="mt-2 text-sm text-muted">
        Deleting your account removes your profile, payment details and login. Groups keep the
        expenses you were part of, under the name “Deleted user”.
      </p>
      {open && config.authEnabled ? (
        <Confirm onCancel={() => setOpen(false)} />
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="mt-4 rounded-xl border border-rose-300/50 px-4 py-2 text-sm font-semibold text-rose-100 transition-colors hover:bg-rose-500/20"
        >
          Delete account
        </button>
      )}
      {open && !config.authEnabled ? (
        <div className="mt-3">
          <Alert tone="error">Accounts can&apos;t be deleted in the demo.</Alert>
        </div>
      ) : null}
    </section>
  );
}

function Confirm({ onCancel }: { onCancel: () => void }) {
  const { deleteAccount } = useAppSession();
  const { data: groups, error, retry } = useLoad(getGroups);
  const { formError, pending, field, onSubmit } = useForm(
    { confirm: "" },
    (v) => (v.confirm.trim() === "DELETE" ? {} : { confirm: "Type DELETE in capital letters." }),
    deleteAccount,
  );

  // Balances first: whoever deletes the account should know what is still open.
  if (!groups) {
    return (
      <div className="mt-4">
        <LoadState error={error} retry={retry} />
      </div>
    );
  }
  const unsettled = groups.filter((g) => g.yourBalanceCents !== 0);

  return (
    <form onSubmit={onSubmit} noValidate className="mt-4 space-y-4">
      {unsettled.length > 0 ? (
        <Alert tone="error">
          You are not settled up yet:
          <ul className="mt-1 list-disc pl-5">
            {unsettled.map((g) => (
              <li key={g.id} className="break-words">
                {g.name}: {formatSignedCents(g.yourBalanceCents)}
              </li>
            ))}
          </ul>
        </Alert>
      ) : null}
      <FormField
        label="Type DELETE to confirm"
        hint="This can't be undone."
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        {...field("confirm")}
      />
      {formError ? <Alert tone="error">{formError.message}</Alert> : null}
      <div className="flex flex-wrap gap-3">
        <button
          type="submit"
          disabled={pending}
          className="rounded-xl bg-rose-500 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-400 disabled:opacity-60"
        >
          {pending ? "Deleting…" : "Delete my account for good"}
        </button>
        <Button type="button" variant="secondary" disabled={pending} onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
