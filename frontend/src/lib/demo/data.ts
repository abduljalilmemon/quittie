// Demo data for every page until the backend has real APIs.
// Money is always integer cents (docs/money-rules.md). EUR only.
// Balances are not stored here: they are calculated from the expenses in ./balances.ts,
// so every group always adds up to exactly 0.

export type Person = {
  id: string;
  name: string;
  email: string;
  /** PayPal.me username, if the person added one. */
  paypalMe?: string;
};

export type Group = {
  id: string;
  name: string;
  emoji: string;
  memberIds: string[];
  createdAt: string; // ISO date
};

export type ExpenseCategory = "food" | "home" | "travel" | "fun" | "other";

export type Expense = {
  id: string;
  groupId: string;
  title: string;
  category: ExpenseCategory;
  paidBy: string; // person id
  amountCents: number;
  /** Split equally between these people (leftover cents: see balances.ts). */
  splitBetween: string[];
  date: string; // ISO date
};

/** The signed-in user. */
export const ME = "u0";

export const people: Person[] = [
  { id: "u0", name: "Shaheryar", email: "shaheryar@example.com", paypalMe: "shaheryar" },
  { id: "u1", name: "Abubakar", email: "abubakar@example.com", paypalMe: "abubakar" },
  { id: "u2", name: "Abdul Jalil", email: "abduljalil@example.com" },
  { id: "u3", name: "Huzaifa", email: "huzaifa@example.com", paypalMe: "huzaifa" },
  { id: "u4", name: "Safwan", email: "safwan@example.com" },
];

export const groups: Group[] = [
  { id: "flat-4b", name: "Flat 4B", emoji: "🏠", memberIds: ["u0", "u2", "u3", "u4"], createdAt: "2026-10-01" },
  { id: "berlin-trip", name: "Berlin trip", emoji: "✈️", memberIds: ["u0", "u1", "u3", "u4"], createdAt: "2026-11-20" },
  { id: "uni-lunch", name: "Uni lunch", emoji: "🍜", memberIds: ["u0", "u1", "u4"], createdAt: "2026-10-15" },
  { id: "football", name: "Football 5-a-side", emoji: "⚽", memberIds: ["u0", "u1", "u2", "u4"], createdAt: "2026-09-05" },
];

export const expenses: Expense[] = [
  // Flat 4B
  { id: "e01", groupId: "flat-4b", title: "Groceries at REWE", category: "food", paidBy: "u0", amountCents: 6420, splitBetween: ["u0", "u2", "u3", "u4"], date: "2026-12-20" },
  { id: "e02", groupId: "flat-4b", title: "Internet bill", category: "home", paidBy: "u2", amountCents: 3996, splitBetween: ["u0", "u2", "u3", "u4"], date: "2026-12-15" },
  { id: "e03", groupId: "flat-4b", title: "Cleaning supplies", category: "home", paidBy: "u3", amountCents: 1850, splitBetween: ["u0", "u2", "u3", "u4"], date: "2026-12-10" },
  { id: "e04", groupId: "flat-4b", title: "Electricity (Nov)", category: "home", paidBy: "u0", amountCents: 8800, splitBetween: ["u0", "u2", "u3", "u4"], date: "2026-12-02" },
  // Berlin trip
  { id: "e05", groupId: "berlin-trip", title: "Train tickets", category: "travel", paidBy: "u1", amountCents: 9100, splitBetween: ["u0", "u1", "u3", "u4"], date: "2026-12-19" },
  { id: "e06", groupId: "berlin-trip", title: "Hostel, 2 nights", category: "travel", paidBy: "u4", amountCents: 16000, splitBetween: ["u0", "u1", "u3", "u4"], date: "2026-12-18" },
  { id: "e07", groupId: "berlin-trip", title: "Döner for everyone", category: "food", paidBy: "u0", amountCents: 3200, splitBetween: ["u0", "u1", "u3", "u4"], date: "2026-12-18" },
  { id: "e08", groupId: "berlin-trip", title: "Museum Island tickets", category: "fun", paidBy: "u3", amountCents: 7600, splitBetween: ["u0", "u1", "u3", "u4"], date: "2026-12-19" },
  // Uni lunch
  { id: "e09", groupId: "uni-lunch", title: "Ramen", category: "food", paidBy: "u0", amountCents: 2730, splitBetween: ["u0", "u1", "u4"], date: "2026-12-18" },
  { id: "e10", groupId: "uni-lunch", title: "Mensa coffee round", category: "food", paidBy: "u4", amountCents: 750, splitBetween: ["u0", "u1", "u4"], date: "2026-12-16" },
  { id: "e11", groupId: "uni-lunch", title: "Pizza Friday", category: "food", paidBy: "u1", amountCents: 3300, splitBetween: ["u0", "u1", "u4"], date: "2026-12-12" },
  // Football
  { id: "e12", groupId: "football", title: "Pitch rental", category: "fun", paidBy: "u2", amountCents: 6000, splitBetween: ["u0", "u1", "u2", "u4"], date: "2026-12-14" },
  { id: "e13", groupId: "football", title: "New ball", category: "fun", paidBy: "u0", amountCents: 3000, splitBetween: ["u0", "u1", "u2", "u4"], date: "2026-12-07" },
  { id: "e14", groupId: "football", title: "Drinks after", category: "food", paidBy: "u1", amountCents: 3000, splitBetween: ["u0", "u1", "u2", "u4"], date: "2026-12-14" },
];

export const categoryLabels: Record<ExpenseCategory, { label: string; icon: string }> = {
  food: { label: "Food", icon: "🍽️" },
  home: { label: "Home", icon: "🏠" },
  travel: { label: "Travel", icon: "🚆" },
  fun: { label: "Fun", icon: "🎉" },
  other: { label: "Other", icon: "📦" },
};

export function personById(id: string): Person {
  const p = people.find((x) => x.id === id);
  if (!p) throw new Error(`Unknown person ${id}`);
  return p;
}

/** "You" for the signed-in user, otherwise the first name. */
export function displayName(id: string): string {
  return id === ME ? "You" : personById(id).name;
}

export function groupById(id: string): Group | undefined {
  return groups.find((g) => g.id === id);
}

/** Newest first. */
export function expensesSorted(list: Expense[] = expenses): Expense[] {
  return [...list].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
}
