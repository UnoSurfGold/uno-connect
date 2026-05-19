import { describe, expect, it } from 'vitest';
import { UnoConnect } from '../src/client.js';
import { UnoConnectError } from '../src/errors.js';
import { memoryStorage } from '../src/storage.js';
import { parseNostrConnectURI } from '../src/uri.js';

describe('UnoConnect constructor', () => {
  it('throws if appName is missing', () => {
    expect(() => new UnoConnect({} as never)).toThrow(UnoConnectError);
  });

  it('starts disconnected', () => {
    const uno = new UnoConnect({ appName: 'Test', storage: memoryStorage() });
    expect(uno.isConnected()).toBe(false);
    expect(uno.getPublicKey()).toBeNull();
    expect(uno.getConnectedIdentity()).toBeNull();
  });
});

describe('UnoConnect.buildConnectURI', () => {
  it('produces a parseable nostrconnect URI with default relay', () => {
    const uno = new UnoConnect({
      appName: 'My App',
      appUrl: 'https://my.app',
      permissions: ['sign_event:1', 'nip44_encrypt'],
      storage: memoryStorage(),
    });
    const bundle = uno.buildConnectURI();
    expect(bundle.uri).toMatch(/^nostrconnect:\/\//);
    expect(bundle.relays).toContain('wss://relay.nostr.uno');
    expect(bundle.clientPubkey).toMatch(/^[a-f0-9]{64}$/);

    const parsed = parseNostrConnectURI(bundle.uri);
    expect(parsed.clientPubkey).toBe(bundle.clientPubkey);
    expect(parsed.relays.length).toBeGreaterThan(0);
    expect(parsed.permissions).toEqual(['sign_event:1', 'nip44_encrypt']);
  });

  it('respects custom relays', () => {
    const uno = new UnoConnect({
      appName: 'App',
      relays: ['wss://relay.example.com', 'wss://relay2.example.com'],
      storage: memoryStorage(),
    });
    const bundle = uno.buildConnectURI();
    expect(bundle.relays).toEqual([
      'wss://relay.example.com',
      'wss://relay2.example.com',
    ]);
  });

  it('reuses the same signer across calls (idempotent URI)', () => {
    const uno = new UnoConnect({ appName: 'Stable', storage: memoryStorage() });
    const a = uno.buildConnectURI();
    const b = uno.buildConnectURI();
    expect(a.clientPubkey).toBe(b.clientPubkey);
  });
});

describe('UnoConnect.signEvent without connect()', () => {
  it('throws not_connected', async () => {
    const uno = new UnoConnect({ appName: 'Test', storage: memoryStorage() });
    await expect(
      uno.signEvent({ kind: 1, content: 'gm', tags: [] }),
    ).rejects.toMatchObject({ code: 'not_connected' });
  });
});

describe('UnoConnect.restoreSession', () => {
  it('returns null when no session exists', async () => {
    const uno = new UnoConnect({ appName: 'NoSession', storage: memoryStorage() });
    expect(await uno.restoreSession()).toBeNull();
  });
});

describe('UnoConnect.disconnect', () => {
  it('is idempotent and clears identity', async () => {
    const uno = new UnoConnect({ appName: 'Test', storage: memoryStorage() });
    let lastIdentity: unknown = 'untouched';
    const u2 = new UnoConnect({
      appName: 'Test2',
      storage: memoryStorage(),
      onIdentityChange: (id) => {
        lastIdentity = id;
      },
    });
    await uno.disconnect();
    await u2.disconnect();
    expect(uno.isConnected()).toBe(false);
    expect(lastIdentity).toBeNull();
  });
});
