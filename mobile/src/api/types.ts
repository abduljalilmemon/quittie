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

/** Someone in a list: `deleted` is only there (and true) for a user who deleted their account. */
export type Person = {
  id: string;
  name: string;
  deleted?: boolean;
};

export type GroupRef = {
  id: string;
  name: string;
};

/** GET /groups items and GET /dashboard → groups. A positive balance means the group owes you. */
export type GroupSummary = {
  id: string;
  name: string;
  emoji: string;
  member_count: number;
  your_balance_cents: number;
};

/** A member with their balance in the group. All balances of a group add up to 0. */
export type Member = {
  id: string;
  name: string;
  balance_cents: number;
  deleted: boolean;
};

/** GET /groups/{id}, POST /groups, PATCH /groups/{id}. Members are sorted by name. */
export type GroupDetail = {
  id: string;
  name: string;
  emoji: string;
  created_at: string;
  members: Member[];
  your_balance_cents: number;
};

/** A suggested payment: from_user pays to_user. */
export type Transfer = {
  from_user: Person;
  to_user: Person;
  amount_cents: number;
};

export type GroupTransfer = Transfer & { group: GroupRef };

/** GET /dashboard. `recent_expenses` is left out until a screen shows it. */
export type Dashboard = {
  user: Person;
  totals: { owed_to_you_cents: number; you_owe_cents: number; net_cents: number };
  groups: GroupSummary[];
  transfers: GroupTransfer[];
};

/** POST /groups/{id}/invites. The url opens the web app's join page. */
export type NewInvite = {
  token: string;
  url: string;
  expires_at: string;
};

/** GET /invites/{token}: no login needed, so only what the join screen shows. */
export type InvitePreview = {
  group: { name: string; emoji: string; member_count: number };
  expires_at: string;
};

export type SplitType = "equal" | "exact" | "shares";

/** One person's part of an expense. `weight` is set only for "shares" (it arrives with that type). */
export type Share = {
  user: Person;
  amount_cents: number;
  weight?: number | null;
};

/** An expense (docs/api.md, "Expenses"). Shares are sorted by user id and add up to amount_cents. */
export type Expense = {
  id: string;
  group: GroupRef;
  title: string;
  amount_cents: number;
  date: string; // calendar date, "2026-12-20"
  paid_by: Person;
  split_type: SplitType;
  shares: Share[];
  /** What this expense means for you: paid (if you did) minus your share. Positive: others owe you. */
  your_net_cents: number;
  created_by: Person;
  created_at: string;
};

/** A page of a list: pass next_cursor back as ?cursor= for the next one. */
export type Page<T> = {
  items: T[];
  next_cursor: string | null;
};
