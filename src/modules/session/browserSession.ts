import type { BrowserSession } from './sessionSlice';

const storageKey = 'mahjerie_session_v1';

function isId(value: unknown): value is string | null {
  return value === null || (typeof value === 'string' && value.length > 0);
}

export function readBrowserSession(): BrowserSession | null {
  try {
    const raw = sessionStorage.getItem(storageKey);
    if (!raw) return null;
    const saved: Partial<BrowserSession> | null = JSON.parse(raw);
    if (
      saved &&
      typeof saved.tokens?.accessToken === 'string' &&
      saved.tokens.accessToken &&
      typeof saved.tokens.refreshToken === 'string' &&
      saved.tokens.refreshToken &&
      isId(saved.organizationId) &&
      isId(saved.storeId)
    ) {
      return {
        tokens: {
          accessToken: saved.tokens.accessToken,
          refreshToken: saved.tokens.refreshToken,
        },
        organizationId: saved.organizationId,
        storeId: saved.organizationId ? saved.storeId : null,
      };
    }
    sessionStorage.removeItem(storageKey);
  } catch {
    // Sessions still work in memory when browser storage is unavailable.
  }
  return null;
}

export function saveBrowserSession(session: BrowserSession | null) {
  try {
    if (session) sessionStorage.setItem(storageKey, JSON.stringify(session));
    else sessionStorage.removeItem(storageKey);
  } catch {
    // A storage error should never prevent login, refresh, or logout.
  }
}
