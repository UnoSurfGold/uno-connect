import { describe, expect, it } from 'vitest';
import {
  clearSession,
  loadSession,
  memoryStorage,
  saveSession,
  sessionKey,
  type PersistedSession,
} from '../src/storage.js';

const fixture: PersistedSession = {
  version: 1,
  appName: 'Test App',
  remote: 'b'.repeat(64),
  userPubkey: 'a'.repeat(64),
  clientSecret: 'c'.repeat(64),
  relays: ['wss://relay.nostr.uno'],
  secret: 'sec',
  identity: { name: 'Social', color: 'oklch(70% 0.18 55)' },
  createdAt: 1700000000000,
};

describe('session storage', () => {
  it('saves and loads a session round-trip', async () => {
    const store = memoryStorage();
    await saveSession(store, fixture);
    const loaded = await loadSession(store, fixture.appName);
    expect(loaded).toEqual(fixture);
  });

  it('returns null when no session exists', async () => {
    const store = memoryStorage();
    expect(await loadSession(store, 'No App')).toBeNull();
  });

  it('clears a session', async () => {
    const store = memoryStorage();
    await saveSession(store, fixture);
    await clearSession(store, fixture.appName);
    expect(await loadSession(store, fixture.appName)).toBeNull();
  });

  it('rejects sessions with wrong version', async () => {
    const store = memoryStorage();
    await store.set(
      sessionKey(fixture.appName),
      JSON.stringify({ ...fixture, version: 999 }),
    );
    expect(await loadSession(store, fixture.appName)).toBeNull();
  });

  it('returns null on corrupt JSON', async () => {
    const store = memoryStorage();
    await store.set(sessionKey('Bad'), '{not valid json');
    expect(await loadSession(store, 'Bad')).toBeNull();
  });

  it('namespaces by appName', () => {
    expect(sessionKey('A')).not.toBe(sessionKey('B'));
    expect(sessionKey('A')).toContain('@nostr-uno/connect:session:');
  });
});
