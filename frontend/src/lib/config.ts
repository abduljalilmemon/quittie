// App-wide settings read from environment variables.
// NEXT_PUBLIC_* values are built into the browser bundle: never put secrets here.
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

export const config = {
  apiUrl: (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000").replace(/\/+$/, ""),
  supabaseUrl,
  supabaseKey,
  /** False without the Supabase values: the app then runs as a demo, without login or /me. */
  authEnabled: Boolean(supabaseUrl && supabaseKey),
} as const;
