import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { config } from "./config";

let client: SupabaseClient | undefined;

/**
 * The Supabase client (login only, see docs/api.md "Auth"). It keeps the session in the
 * browser and refreshes it. Call it in effects and event handlers, not while rendering,
 * and only if `config.authEnabled`.
 */
export function getSupabase(): SupabaseClient {
  client ??= createClient(config.supabaseUrl, config.supabaseKey);
  return client;
}
