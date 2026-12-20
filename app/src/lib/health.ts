export type HealthStatus = 'checking' | 'ok' | 'error';

const TIMEOUT_MS = 5000;

/**
 * Calls GET {EXPO_PUBLIC_API_URL}/health. Returns 'ok' only if the backend
 * answers 200 with {"status":"ok"}; anything else (no URL, network error,
 * timeout, 503) is 'error'.
 */
export async function checkHealth(
  baseUrl: string | undefined = process.env.EXPO_PUBLIC_API_URL,
): Promise<'ok' | 'error'> {
  if (!baseUrl) return 'error';

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${baseUrl.replace(/\/+$/, '')}/health`, {
      signal: controller.signal,
    });
    if (!res.ok) return 'error';
    const body: unknown = await res.json();
    return (body as { status?: unknown } | null)?.status === 'ok' ? 'ok' : 'error';
  } catch {
    return 'error';
  } finally {
    clearTimeout(timer);
  }
}
