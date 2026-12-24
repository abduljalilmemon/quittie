import { config } from "./config";
import { getSupabase } from "./supabase";
import { FormError } from "./useForm";

const TIMEOUT_MS = 15_000;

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
  return new ApiError(
    response.status,
    error?.code ?? "error",
    error?.message ?? "Something went wrong. Please try again.",
    error?.fields,
  );
}

/** Calls the backend as the logged-in user. Throws ApiError for every failure. */
export async function apiFetch<T>(
  path: string,
  { method = "GET", body }: { method?: string; body?: unknown } = {},
): Promise<T> {
  // getSession refreshes the access token first if it has expired.
  const { data, error } = await getSupabase().auth.getSession();
  if (error?.name === "AuthRetryableFetchError") throw unreachable(); // offline isn't logged out
  const token = data.session?.access_token;
  if (!token) throw new ApiError(401, "not_authenticated", "Log in again.");

  let response: Response;
  try {
    response = await fetch(config.apiUrl + path, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw unreachable();
  }
  if (!response.ok) throw await toApiError(response);
  return response.json();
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
