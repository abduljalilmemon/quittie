import { config } from "./config";
import { getSupabase } from "./supabase";
import { FormError } from "./useForm";

// The free server sleeps when nobody uses it and needs about a minute to wake up.
const TIMEOUT_MS = 75_000;
const RETRY_AFTER_MS = 1_000;

/** An error from the backend, in the format of docs/api.md. Status 0: no answer at all. */
export class ApiError extends FormError {
  constructor(
    readonly status: number,
    code: string,
    message: string,
    fields?: Record<string, string>,
  ) {
    super(message, code, fields);
    this.name = "ApiError";
  }
}

const unreachable = () =>
  new ApiError(0, "network_error", "Can't reach Quittie. Check your connection.");

async function toApiError(response: Response): Promise<ApiError> {
  const body = await response.json().catch(() => null);
  const error = body?.error;
  // Some of the backend's field messages start with "Value error, ", which says nothing to users.
  const fields = Object.entries((error?.fields ?? {}) as Record<string, string>).map(
    ([name, text]) => [name, text.replace(/^Value error, /, "")],
  );
  return new ApiError(
    response.status,
    error?.code ?? "error",
    error?.message ?? "Something went wrong. Please try again.",
    Object.fromEntries(fields),
  );
}

/**
 * For .catch() after apiFetch: puts the API's field messages under the form's names, so they
 * show at the right input.
 */
export const renameFields =
  (names: Record<string, string>) =>
  (err: unknown): never => {
    if (!(err instanceof ApiError)) throw err;
    const fields = Object.entries(err.fields).map(([name, text]) => [names[name] ?? name, text]);
    throw new ApiError(err.status, err.code, err.message, Object.fromEntries(fields));
  };

let onLoginRefused: (() => void) | null = null;

/** Called when the backend answers 401. <AppSession> uses it to end the login. */
export function setOnLoginRefused(handler: (() => void) | null) {
  onLoginRefused = handler;
}

async function accessToken(): Promise<string> {
  // getSession refreshes the access token first if it has expired.
  const { data, error } = await getSupabase().auth.getSession();
  if (error?.name === "AuthRetryableFetchError") throw unreachable(); // offline isn't logged out
  if (!data.session) throw new ApiError(401, "not_authenticated", "Log in again.");
  return data.session.access_token;
}

/**
 * Calls the backend, as the logged-in user unless `login` is false.
 * `body` is sent as JSON, a File as it is.
 * Throws ApiError for every failure.
 */
export async function apiFetch<T>(
  path: string,
  {
    method = "GET",
    body,
    login = true,
    timeoutMs = TIMEOUT_MS,
  }: { method?: string; body?: unknown; login?: boolean; timeoutMs?: number } = {},
): Promise<T> {
  const token = login ? await accessToken() : null;

  const send = () =>
    fetch(config.apiUrl + path, {
      method,
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(body === undefined || body instanceof File ? {} : { "Content-Type": "application/json" }),
      },
      // For a File, fetch sets the Content-Type itself.
      body: body === undefined || body instanceof File ? body : JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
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
  return response.status === 204 ? (undefined as T) : response.json();
}

/** GET /health: true if the API runs and can reach its database. */
export async function isApiHealthy(): Promise<boolean> {
  try {
    const response = await fetch(`${config.apiUrl}/health`, {
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    return response.ok;
  } catch {
    return false;
  }
}
