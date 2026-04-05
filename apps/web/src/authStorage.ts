const SESSION_KEY = "promptly:sessionToken";

export function getSessionToken(): string | null {
  try {
    return sessionStorage.getItem(SESSION_KEY);
  } catch {
    return null;
  }
}

export function setSessionToken(token: string): void {
  sessionStorage.setItem(SESSION_KEY, token);
}

export function clearSessionToken(): void {
  sessionStorage.removeItem(SESSION_KEY);
}

/** When set, dev token bypass is ignored until next successful email login. */
const SIGNED_OUT_FLAG = "promptly:signedOut";

export function markSignedOut(): void {
  try {
    sessionStorage.setItem(SIGNED_OUT_FLAG, "1");
  } catch {
    /* ignore */
  }
}

export function clearSignedOutFlag(): void {
  try {
    sessionStorage.removeItem(SIGNED_OUT_FLAG);
  } catch {
    /* ignore */
  }
}

function hasSignedOutFlag(): boolean {
  try {
    return sessionStorage.getItem(SIGNED_OUT_FLAG) === "1";
  } catch {
    return false;
  }
}

/**
 * True if the user may use the app: session token, or dev bearer from env (unless user signed out of a session).
 */
export function isAuthenticated(): boolean {
  if (hasSignedOutFlag() && !getSessionToken()) {
    return false;
  }
  if (getSessionToken()) return true;
  if (import.meta.env.VITE_DEV_TOKEN) return true;
  return false;
}

/** Same token source as `api.ts` for non-fetch helpers (e.g. TTS). */
export function getBearerTokenForApi(): string {
  const s = getSessionToken();
  if (s) return s;
  return import.meta.env.VITE_DEV_TOKEN ?? "dev-token";
}
