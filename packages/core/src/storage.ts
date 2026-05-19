/**
 * Pluggable storage adapter for session persistence.
 *
 * Default uses `localStorage` in browser. Provide a custom adapter for
 * SSR / Capacitor Preferences / IndexedDB / etc.
 */

import { UnoConnectError } from './errors.js';

export interface ConnectStorage {
  get(key: string): string | null | Promise<string | null>;
  set(key: string, value: string): void | Promise<void>;
  remove(key: string): void | Promise<void>;
}

/**
 * Default browser storage backed by `localStorage`. Returns `null` from
 * `get` if `localStorage` is unavailable (so SSR pre-hydrate is safe).
 */
export const localStorageAdapter: ConnectStorage = {
  get(key) {
    if (typeof globalThis === 'undefined') return null;
    const ls = (globalThis as { localStorage?: Storage }).localStorage;
    if (!ls) return null;
    try {
      return ls.getItem(key);
    } catch {
      return null;
    }
  },
  set(key, value) {
    if (typeof globalThis === 'undefined') {
      throw new UnoConnectError('storage_unavailable', 'localStorage is not available');
    }
    const ls = (globalThis as { localStorage?: Storage }).localStorage;
    if (!ls) {
      throw new UnoConnectError('storage_unavailable', 'localStorage is not available');
    }
    ls.setItem(key, value);
  },
  remove(key) {
    if (typeof globalThis === 'undefined') return;
    const ls = (globalThis as { localStorage?: Storage }).localStorage;
    if (!ls) return;
    try {
      ls.removeItem(key);
    } catch {
      /* ignore */
    }
  },
};

/** In-memory adapter, mainly for tests and SSR safety. */
export function memoryStorage(): ConnectStorage {
  const map = new Map<string, string>();
  return {
    get(key) {
      return map.get(key) ?? null;
    },
    set(key, value) {
      map.set(key, value);
    },
    remove(key) {
      map.delete(key);
    },
  };
}

/** Stored session payload. */
export interface PersistedSession {
  version: 1;
  appName: string;
  remote: string; // remote signer pubkey
  userPubkey: string;
  clientSecret: string; // hex private key used as the client identity
  relays: string[];
  secret?: string;
  identity?: {
    name?: string;
    color?: string;
    avatar?: string;
  };
  createdAt: number;
}

export function sessionKey(appName: string): string {
  return `@nostr-uno/connect:session:${appName}`;
}

export async function loadSession(
  storage: ConnectStorage,
  appName: string,
): Promise<PersistedSession | null> {
  const raw = await storage.get(sessionKey(appName));
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as PersistedSession;
    if (parsed.version !== 1) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function saveSession(
  storage: ConnectStorage,
  session: PersistedSession,
): Promise<void> {
  await storage.set(sessionKey(session.appName), JSON.stringify(session));
}

export async function clearSession(
  storage: ConnectStorage,
  appName: string,
): Promise<void> {
  await storage.remove(sessionKey(appName));
}
