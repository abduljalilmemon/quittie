import type { AuthError } from "@supabase/supabase-js";

import { AppError } from "@/lib/errors";

// The same words as the web app (frontend/src/features/auth/api.ts), plus the link errors
// that only happen on a phone.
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
  // PKCE: the link only works on the phone that asked for it.
  bad_code_verifier: "Open the link on the phone where you asked for it.",
  flow_state_not_found: "This link has expired or was already used. Ask for a new one.",
  flow_state_expired: "This link has expired or was already used. Ask for a new one.",
};

/** A Supabase error as an AppError with a message for the user. */
export function toAppError(error: Pick<AuthError, "code" | "name">): AppError {
  const code = error.code ?? "error";
  const message = MESSAGES[code];
  if (message) return new AppError(message, code);
  if (error.name === "AuthRetryableFetchError") {
    return new AppError("Can't reach the login service. Check your connection.", "network_error");
  }
  return new AppError("Something went wrong. Please try again.", code);
}
