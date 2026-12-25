// App settings from mobile/.env.local (see .env.example). EXPO_PUBLIC_* values are built
// into the app, so only public values belong there.
//
// Expo inlines only `process.env.EXPO_PUBLIC_X` written out in full, so keep each one literal.

export type Config = {
  apiUrl: string;
  supabaseUrl: string;
  supabaseKey: string;
};

export const config: Config = {
  apiUrl: (process.env.EXPO_PUBLIC_API_URL ?? "https://quittie.onrender.com").replace(/\/+$/, ""),
  supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL ?? "",
  supabaseKey: process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "",
};

/** What is wrong with the settings, in words for the developer. Empty when all is fine. */
export function configProblems({ apiUrl, supabaseUrl, supabaseKey }: Config): string[] {
  const problems: string[] = [];
  if (!/^https?:\/\/\S+$/.test(apiUrl)) problems.push("EXPO_PUBLIC_API_URL is not a web address.");
  if (!supabaseUrl) problems.push("EXPO_PUBLIC_SUPABASE_URL is missing.");
  else if (!/^https:\/\/\S+$/.test(supabaseUrl)) {
    problems.push("EXPO_PUBLIC_SUPABASE_URL must start with https://.");
  }
  if (!supabaseKey) problems.push("EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY is missing.");
  else if (supabaseKey.startsWith("sb_secret_")) {
    // A secret key in the app would give anyone who installs it full access to the project.
    problems.push(
      "EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY holds the SECRET key. Use the publishable key, " +
        "and delete the secret key from this file.",
    );
  }
  return problems;
}
