import { toPerson, type PersonResponse } from "@/features/expenses/api";
import { apiFetch } from "@/lib/api";
import type { Page } from "@/lib/usePages";

import type { Method, Payment, PaymentDetails, PaymentInput } from "./types";

type PaymentDetailsResponse = {
  to_user: PersonResponse;
  amount_cents: number;
  reference: string;
  bank_transfer: {
    account_holder: string;
    iban: string;
    bic: string | null;
    girocode_svg: string;
  } | null;
  paypal_me_url: string | null;
};

type SettlementResponse = {
  id: string;
  from_user: PersonResponse;
  to_user: PersonResponse;
  amount_cents: number;
  method: Method;
  created_by: PersonResponse;
  created_at: string;
};

const toPayment = (r: SettlementResponse): Payment => ({
  id: r.id,
  from: toPerson(r.from_user),
  to: toPerson(r.to_user),
  amountCents: r.amount_cents,
  method: r.method,
  createdBy: toPerson(r.created_by),
  createdAt: r.created_at,
});

const groupPath = (groupId: string) => `/groups/${encodeURIComponent(groupId)}`;

/** Only for somebody you owe right now, for everything you owe them in this group. */
export async function getPaymentDetails(
  groupId: string,
  toUserId: string,
): Promise<PaymentDetails> {
  const r = await apiFetch<PaymentDetailsResponse>(
    `${groupPath(groupId)}/payment-details?to_user_id=${encodeURIComponent(toUserId)}`,
  );
  return {
    to: toPerson(r.to_user),
    amountCents: r.amount_cents,
    reference: r.reference,
    bankTransfer: r.bank_transfer && {
      accountHolder: r.bank_transfer.account_holder,
      iban: r.bank_transfer.iban,
      bic: r.bank_transfer.bic,
      girocodeSvg: r.bank_transfer.girocode_svg,
    },
    paypalMeUrl: r.paypal_me_url,
  };
}

export async function recordPayment(groupId: string, input: PaymentInput): Promise<Payment> {
  const body = {
    from_user_id: input.fromUserId,
    to_user_id: input.toUserId,
    amount_cents: input.amountCents,
    method: input.method,
  };
  return toPayment(
    await apiFetch<SettlementResponse>(`${groupPath(groupId)}/settlements`, {
      method: "POST",
      body,
    }),
  );
}

/** Newest first. */
export async function getPayments(groupId: string, cursor?: string): Promise<Page<Payment>> {
  const query = cursor ? `?cursor=${encodeURIComponent(cursor)}` : "";
  const r = await apiFetch<{ items: SettlementResponse[]; next_cursor: string | null }>(
    `${groupPath(groupId)}/settlements${query}`,
  );
  return { items: r.items.map(toPayment), nextCursor: r.next_cursor };
}

export async function deletePayment(groupId: string, id: string): Promise<void> {
  await apiFetch<void>(`${groupPath(groupId)}/settlements/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}
