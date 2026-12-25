// The one place that talks to the Quittie backend (docs/api.md).
// Same behaviour as the web app's client (frontend/src/lib/api.ts), with a longer timeout:
// the free backend sleeps after 15 quiet minutes and takes about a minute to wake up.

import { config } from "@/lib/config";
import { AppError } from "@/lib/errors";
import { getSupabase } from "@/lib/supabase";

const TIMEOUT_MS = 75_000;
const RETRY_AFTER_MS = 1_000;

/** An error from the backend, in the format of docs/api.md. Status 0: no answer at all. */
export class ApiError extends AppError {
  constructor(
    readonly status: number,
    code: string,
    message: string,
    readonly fields?: Record<string, string>,
  ) {
    super(message, code);
    this.name = "ApiError";
  }
}

const unreachable = () =>
  new ApiError(0, "network_error", "Can't reach Quittie. Check your connection.");

async function toApiError(response: Response): Promise<ApiError> {
  const body = await response.json().catch(() => null);
  const error = body?.error;
  return new ApiError(
    response.status,
    typeof error?.code === "string" ? error.code : "error",
    typeof error?.message === "string" ? error.message : "Something went wrong. Please try again.",
    error?.fields,
  );
}

let onLoginRefused: (() => void) | null = null;

/** Called when the backend answers 401. The session provider uses it to end the login. */
export function setOnLoginRefused(handler: (() => void) | null): void {
  onLoginRefused = handler;
}

async function accessToken(): Promise<string> {
  // getSession refreshes the access token first if it has expired.
  const { data, error } = await getSupabase().auth.getSession();
  if (error?.name === "AuthRetryableFetchError") throw unreachable(); // offline isn't logged out
  if (!data.session) throw new ApiError(401, "not_authenticated", "Log in again.");
  return data.session.access_token;
}

type Options = { method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE"; body?: unknown; login?: boolean };

/** Calls the backend, as the logged-in user unless `login` is false. Throws ApiError for every failure. */
export async function apiFetch<T>(path: string, { method = "GET", body, login = true }: Options = {}): Promise<T> {
  const token = login ? await accessToken() : null;

  const send = () =>
    fetch(config.apiUrl + path, {
      method,
      headers: {
        Accept: "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    }).catch(() => {
      throw unreachable();
    });

  let response = await send();
  if (response.status === 503 && method === "GET") {
    // Just after it starts, the backend answers 503 while it fetches the login keys.
    await new Promise((resolve) => setTimeout(resolve, RETRY_AFTER_MS));
    response = await send();
  }
  if (login && response.status === 401) onLoginRefused?.();
  if (!response.ok) throw await toApiError(response);
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}
