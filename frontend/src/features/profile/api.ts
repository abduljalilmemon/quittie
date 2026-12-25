import { apiFetch, renameFields } from "@/lib/api";

import type { BankAccount, Me, MeUpdate } from "./types";

type BankAccountResponse = { account_holder: string; iban: string; bic: string | null };

type MeResponse = {
  id: string;
  name: string;
  email: string | null;
  paypal_me: string | null;
  bank_account?: BankAccountResponse | null;
};

const toBankAccount = (r: BankAccountResponse): BankAccount => ({
  accountHolder: r.account_holder,
  iban: r.iban,
  bic: r.bic,
});

const toMe = (r: MeResponse): Me => ({
  id: r.id,
  name: r.name,
  email: r.email,
  paypalMe: r.paypal_me,
  bankAccount: r.bank_account ? toBankAccount(r.bank_account) : null,
});

export async function getMe(): Promise<Me> {
  return toMe(await apiFetch<MeResponse>("/me"));
}

export async function updateMe(update: MeUpdate): Promise<Me> {
  const body = { name: update.name, paypal_me: update.paypalMe };
  return toMe(
    await apiFetch<MeResponse>("/me", { method: "PATCH", body }).catch(
      renameFields({ paypal_me: "paypalMe" }),
    ),
  );
}

export async function putBankAccount(account: BankAccount): Promise<BankAccount> {
  const body = { account_holder: account.accountHolder, iban: account.iban, bic: account.bic };
  return toBankAccount(
    await apiFetch<BankAccountResponse>("/me/bank-account", { method: "PUT", body }).catch(
      renameFields({ account_holder: "accountHolder" }),
    ),
  );
}

export async function deleteBankAccount(): Promise<void> {
  await apiFetch<void>("/me/bank-account", { method: "DELETE" });
}

/** Deletes the account for good, with the login. Balances in groups stay as they are. */
export async function deleteMe(): Promise<void> {
  await apiFetch<void>("/me", { method: "DELETE", body: { confirm: "DELETE" } });
}
