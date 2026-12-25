"use client";

import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { useAppSession } from "@/features/session/AppSession";
import { useForm, type FieldErrors } from "@/lib/useForm";

import type { Me } from "../types";
import { PaymentVisibilityNotice } from "./PaymentVisibilityNotice";

type BankValues = { accountHolder: string; iban: string; bic: string };

// The backend checks the IBAN and BIC themselves.
function validateBankAccount(v: BankValues): FieldErrors<BankValues> {
  const errors: FieldErrors<BankValues> = {};
  const nameLength = [...v.accountHolder.trim()].length;
  if (!nameLength) errors.accountHolder = "Enter the name on the account.";
  else if (nameLength > 70) errors.accountHolder = "Use at most 70 characters.";
  if (!v.iban.trim()) errors.iban = "Enter your IBAN.";
  return errors;
}

export function BankAccountForm({ me, onDone }: { me: Me; onDone: (saved: boolean) => void }) {
  const { saveBankAccount } = useAppSession();
  const { formError, pending, field, onSubmit } = useForm<BankValues>(
    {
      accountHolder: me.bankAccount?.accountHolder ?? me.name,
      iban: me.bankAccount?.iban ?? "",
      bic: me.bankAccount?.bic ?? "",
    },
    validateBankAccount,
    async (v) => {
      await saveBankAccount({
        accountHolder: v.accountHolder.trim(),
        iban: v.iban.trim(),
        bic: v.bic.trim() || null,
      });
      onDone(true);
    },
  );

  return (
    <form onSubmit={onSubmit} noValidate autoComplete="off" className="space-y-4">
      <FormField
        label="Account holder"
        hint="The name exactly as your bank knows it."
        {...field("accountHolder")}
      />
      <FormField label="IBAN" autoCapitalize="characters" spellCheck={false} {...field("iban")} />
      <FormField
        label="BIC (optional)"
        autoCapitalize="characters"
        spellCheck={false}
        {...field("bic")}
      />
      <PaymentVisibilityNotice />
      {formError ? <Alert tone="error">{formError.message}</Alert> : null}
      <div className="flex gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </Button>
        <Button type="button" variant="secondary" disabled={pending} onClick={() => onDone(false)}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
