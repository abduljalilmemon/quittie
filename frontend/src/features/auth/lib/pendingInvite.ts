// Someone who opens an invite link logged out comes back to it after logging in.
// localStorage, because the link in the verification email opens in a new tab.
const KEY = "quittie-pending-invite";

export function rememberInvite(token: string, expiresAt: string) {
  localStorage.setItem(KEY, JSON.stringify({ token, expiresAt }));
}

export function forgetInvite() {
  localStorage.removeItem(KEY);
}

/** The page to open after login: the remembered invite, or the dashboard. */
export function afterLoginPath(): string {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (typeof saved?.token === "string" && Date.parse(saved.expiresAt) > Date.now()) {
      return `/join/${encodeURIComponent(saved.token)}`;
    }
  } catch {
    // Not ours or damaged: ignore it.
  }
  forgetInvite();
  return "/dashboard";
}
