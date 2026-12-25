// Whether this user has agreed, on this device, that photos go to an AI provider.
const key = (userId: string) => `quittie-scan-consent-${userId}`;

export function hasScanConsent(userId: string): boolean {
  try {
    return localStorage.getItem(key(userId)) === "1";
  } catch {
    return false; // Storage is blocked: ask every time.
  }
}

export function saveScanConsent(userId: string) {
  try {
    localStorage.setItem(key(userId), "1");
  } catch {
    // Storage is blocked: ask again next time.
  }
}
