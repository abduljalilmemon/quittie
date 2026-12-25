import type { Person } from "@/features/expenses/types";

export type Method = "girocode" | "paypal" | "cash" | "other";

/** How to pay somebody you owe. Holds their IBAN: keep it in memory only. */
export type PaymentDetails = {
  to: Person;
  amountCents: number;
  reference: string;
  bankTransfer: {
    accountHolder: string;
    iban: string;
    bic: string | null;
    /** The QR code as a data URL. */
    girocodeSvg: string;
  } | null;
  paypalMeUrl: string | null;
};

/** A payment made outside Quittie, recorded here. */
export type Payment = {
  id: string;
  from: Person;
  to: Person;
  amountCents: number;
  method: Method;
  createdBy: Person;
  createdAt: string;
};

export type PaymentInput = {
  fromUserId: string;
  toUserId: string;
  amountCents: number;
  method: Method;
};
