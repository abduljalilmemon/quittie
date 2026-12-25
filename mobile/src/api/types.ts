// Response types from docs/api.md. Field names stay exactly as the API sends them (snake_case),
// so they can be searched for in the contract and the backend.

export type BankAccount = {
  account_holder: string;
  iban: string;
  bic: string | null;
};

/** GET /me and PATCH /me. The only place with the user's own email and bank details. */
export type Me = {
  id: string;
  name: string;
  email: string | null;
  paypal_me: string | null;
  bank_account: BankAccount | null;
};
