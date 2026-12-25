// Invite links look like https://<web app>/join/<token> (docs/api.md, "Invites").
// The token comes from Python's secrets.token_urlsafe: letters, digits, "-" and "_".

const TOKEN = "[A-Za-z0-9_-]{16,128}";
const IN_LINK = new RegExp(`/join/(${TOKEN})(?:[/?#]|$)`);
const BARE = new RegExp(`^${TOKEN}$`);

/** The token from a pasted invite link (or a bare token), or null if it isn't one. */
export function parseInviteToken(input: string): string | null {
  const text = input.trim();
  return IN_LINK.exec(text)?.[1] ?? (BARE.test(text) ? text : null);
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** "This link expires in 6 days." for the join screen. */
export function expiresText(expiresAt: string, now: Date = new Date()): string {
  const left = new Date(expiresAt).getTime() - now.getTime();
  if (left <= 0) return "This link has expired.";
  const days = Math.ceil(left / DAY_MS);
  return days <= 1 ? "This link expires within a day." : `This link expires in ${days} days.`;
}

/** The message that goes with an invite link in WhatsApp, Telegram, … */
export function shareMessage(groupName: string, url: string): string {
  return `Join "${groupName}" on Quittie to split costs with us: ${url}`;
}
