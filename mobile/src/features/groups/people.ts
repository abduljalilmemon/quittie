import type { Person, Transfer } from "@/api/types";

/** "You" for the logged-in user, else the name (docs/api.md: people always come with their id). */
export function nameFor(person: Person, meId: string | undefined): string {
  return person.id === meId ? "You" : person.name;
}

/** Who pays whom, from the viewer's side: "You owe Jonas", "Lena owes you" or "Lena owes Jonas". */
export function transferText(transfer: Transfer, meId: string | undefined): string {
  if (transfer.from_user.id === meId) return `You owe ${transfer.to_user.name}`;
  if (transfer.to_user.id === meId) return `${transfer.from_user.name} owes you`;
  return `${transfer.from_user.name} owes ${transfer.to_user.name}`;
}

/**
 * The transfer as money for the viewer: negative when they pay, positive when they get paid,
 * 0 when it's between two others.
 */
export function transferCentsFor(transfer: Transfer, meId: string | undefined): number {
  if (transfer.from_user.id === meId) return -transfer.amount_cents;
  if (transfer.to_user.id === meId) return transfer.amount_cents;
  return 0;
}
