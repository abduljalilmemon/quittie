// Login, signup and passwords: the browser talks to Supabase directly (docs/api.md, "Auth").

import { isAuthError, type AuthError } from "@supabase/supabase-js";

import { getSupabase } from "@/lib/supabase";
import { FormError } from "@/lib/useForm";

const MESSAGES: Record<string, string> = {
  invalid_credentials: "Email or password is wrong.",
  email_not_confirmed: "Your email is not verified yet. Open the link we sent you.",
  user_already_exists: "There is already an account with this email. Log in instead.",
  email_exists: "There is already an account with this email. Log in instead.",
  email_address_invalid: "This email address can't be used.",
  weak_password: "This password is too weak. Try a longer one.",
  same_password: "Choose a password that is different from your old one.",
  signup_disabled: "Sign up is closed at the moment.",
  over_email_send_rate_limit: "Too many emails sent. Wait a few minutes and try again.",
  over_request_rate_limit: "Too many tries. Wait a few minutes and try again.",
  otp_expired: "This link has expired or was already used. Ask for a new one.",
};

function toFormError(error: AuthError): FormError {
  const code = error.code ?? "error";
  if (MESSAGES[code]) return new FormError(MESSAGES[code], code);
  if (error.name === "AuthRetryableFetchError") {
    return new FormError("Can't reach the login service. Check your connection.", "network_error");
  }
  return new FormError("Something went wrong. Please try again.", code);
}

function check({ error }: { error: AuthError | null }) {
  if (error) throw toFormError(error);
}

const pageUrl = (path: string) => window.location.origin + path;

export async function logIn(email: string, password: string) {
  check(await getSupabase().auth.signInWithPassword({ email: email.trim(), password }));
}

/** True if the user is logged in right away (the project doesn't ask to verify emails). */
export async function signUp(name: string, email: string, password: string): Promise<boolean> {
  const result = await getSupabase().auth.signUp({
    email: email.trim(),
    password,
    options: { data: { name: name.trim() }, emailRedirectTo: pageUrl("/login") },
  });
  check(result);
  return result.data.session !== null;
}

export async function resendVerification(email: string) {
  check(
    await getSupabase().auth.resend({
      type: "signup",
      email: email.trim(),
      options: { emailRedirectTo: pageUrl("/login") },
    }),
  );
}

export async function sendResetLink(email: string) {
  check(
    await getSupabase().auth.resetPasswordForEmail(email.trim(), {
      redirectTo: pageUrl("/reset-password"),
    }),
  );
}

/** Needs a session: from the reset link, or a user who is already logged in. */
export async function setNewPassword(password: string) {
  check(await getSupabase().auth.updateUser({ password }));
}

/** Logs out on this device only. Always clears the local session, even offline. */
export async function logOut() {
  await getSupabase().auth.signOut({ scope: "local" });
}

export async function isLoggedIn(): Promise<boolean> {
  const { data } = await getSupabase().auth.getSession();
  return data.session !== null;
}

/**
 * Finishes an email link (Supabase puts the session, or an error, in the URL hash) and
 * says whether the user is logged in now. Throws FormError for a bad link.
 */
export async function finishEmailLink(): Promise<boolean> {
  const { error } = await getSupabase().auth.initialize();
  if (error) {
    // For redirect errors the useful code (otp_expired) is in details, not in code.
    const code = "details" in error ? (error.details as { code?: string } | null)?.code : undefined;
    if (code && MESSAGES[code]) throw new FormError(MESSAGES[code], code);
    throw isAuthError(error) ? toFormError(error) : new FormError("This link didn't work.");
  }
  return isLoggedIn();
}
