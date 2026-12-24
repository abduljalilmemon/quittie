// Remembers the email between /signup and /verify-email, for "Resend email".
// Not in the URL, because URLs end up in logs and history. Gone when the tab is closed.
const KEY = "quittie-signup-email";

export function rememberSignupEmail(email: string) {
  sessionStorage.setItem(KEY, email.trim());
}

export function signupEmail(): string | null {
  return sessionStorage.getItem(KEY);
}
