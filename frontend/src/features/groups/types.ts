// Groups as the pages use them. All money is integer cents.

export type GroupSummary = {
  id: string;
  name: string;
  emoji: string;
  memberCount: number;
  /** Positive: the group owes you. Negative: you owe the group. */
  yourBalanceCents: number;
};

export type GroupMember = {
  id: string;
  name: string;
  balanceCents: number;
  deleted: boolean;
};

export type Group = {
  id: string;
  name: string;
  emoji: string;
  /** Sorted by name. Their balances add up to 0. */
  members: GroupMember[];
  yourBalanceCents: number;
};

export type GroupInput = { name: string; emoji: string };

/** An invite link. Anyone who has it can join: keep it in memory only. */
export type Invite = { url: string; expiresAt: string };

export type InvitePreview = {
  group: { name: string; emoji: string; memberCount: number };
  expiresAt: string;
};
