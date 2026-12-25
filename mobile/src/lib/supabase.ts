// The Supabase client, for login only (docs/api.md, "Auth"): everything else goes to our backend.
import "expo-sqlite/localStorage/install";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { AppState } from "react-native";

import { config } from "./config";

let client: SupabaseClient | undefined;

/** Created on first use, so the app can show a helpful screen when the settings are missing. */
export function getSupabase(): SupabaseClient {
  if (!client) {
    client = createClient(config.supabaseUrl, config.supabaseKey, {
      auth: {
        storage: localStorage, // keeps the login across app starts (expo-sqlite)
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false, // a phone has no page URL; email links go to auth/confirm
        flowType: "pkce", // email links carry a one-time ?code= instead of tokens
      },
    });
    // Refresh tokens only while the app is open (Expo's Supabase guide).
    AppState.addEventListener("change", (state) => {
      if (state === "active") client?.auth.startAutoRefresh();
      else client?.auth.stopAutoRefresh();
    });
  }
  return client;
}
