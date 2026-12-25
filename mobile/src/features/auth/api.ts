// Login, sign up and passwords: the app talks to Supabase directly (docs/api.md, "Auth").
// Email links come back into the app at quittie://auth/confirm and quittie://reset-password
// (exp://…/--/… in Expo Go). Supabase only sends users there if these addresses are on its
// list of allowed redirect URLs.

import type { AuthError } from "@supabase/supabase-js";
import * as Linking from "expo-linking";

import { getSupabase } from "@/lib/supabase";

import { toAppError } from "./messages";

function check({ error }: { error: AuthError | null }): void {
  if (error) throw toAppError(error);
}

export const confirmUrl = () => Linking.createURL("auth/confirm");
export const resetPasswordUrl = () => Linking.createURL("reset-password");

export async function logIn(email: string, password: string): Promise<void> {
  check(await getSupabase().auth.signInWithPassword({ email: email.trim(), password }));
}

/** True if the user is logged in right away (the project doesn't ask to verify emails). */
export async function signUp(name: string, email: string, password: string): Promise<boolean> {
  const result = await getSupabase().auth.signUp({
    email: email.trim(),
    password,
    options: { data: { name: name.trim() }, emailRedirectTo: confirmUrl() },
  });
  check(result);
  return result.data.session !== null;
}

export async function resendVerification(email: string): Promise<void> {
  check(
    await getSupabase().auth.resend({
      type: "signup",
      email: email.trim(),
      options: { emailRedirectTo: confirmUrl() },
    }),
  );
}

export async function sendResetLink(email: string): Promise<void> {
  check(await getSupabase().auth.resetPasswordForEmail(email.trim(), { redirectTo: resetPasswordUrl() }));
}

/** Turns the one-time ?code= from an email link into a login on this phone. */
export async function finishEmailLink(code: string): Promise<void> {
  check(await getSupabase().auth.exchangeCodeForSession(code));
}

/** Needs a login: from the reset link, or a user who is already logged in. */
export async function setNewPassword(password: string): Promise<void> {
  check(await getSupabase().auth.updateUser({ password }));
}

/** Logs out on this phone only. Always clears the local login, even offline. */
export async function logOut(): Promise<void> {
  await getSupabase().auth.signOut({ scope: "local" });
}
