/**
 * Tests for `buildNip07Provider()` — exercises the full NIP-07 surface,
 * lazy connect, and concurrent-call dedup.
 */

import { describe, expect, it, vi } from 'vitest';
import { UnoConnect, type ConnectedIdentity } from '@nostr-uno/connect';
import { buildNip07Provider, isShim } from '../src/provider.js';

const IDENTITY: ConnectedIdentity = {
  pubkey: 'a'.repeat(64),
  npub: 'npub1xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
  name: 'Test',
};

function makeClient(identity: ConnectedIdentity = IDENTITY): UnoConnect {
  const client = new UnoConnect({ appName: 'shim-test' });
  vi.spyOn(client, 'connect').mockImplementation(async () => {
    (client as unknown as { currentIdentity: ConnectedIdentity | null }).currentIdentity = identity;
    return identity;
  });
  vi.spyOn(client, 'getConnectedIdentity').mockImplementation(() => {
    return (client as unknown as { currentIdentity: ConnectedIdentity | null }).currentIdentity;
  });
  vi.spyOn(client, 'signEvent').mockImplementation(async (template) => ({
    id: 'sig-id',
    pubkey: identity.pubkey,
    sig: 'sig-sig',
    created_at: Math.floor(Date.now() / 1000),
    kind: template.kind,
    content: template.content,
    tags: template.tags,
  }));
  vi.spyOn(client, 'nip04Encrypt').mockResolvedValue('enc-04');
  vi.spyOn(client, 'nip04Decrypt').mockResolvedValue('dec-04');
  vi.spyOn(client, 'nip44Encrypt').mockResolvedValue('enc-44');
  vi.spyOn(client, 'nip44Decrypt').mockResolvedValue('dec-44');
  vi.spyOn(client, 'getRelays').mockReturnValue({
    'wss://relay.nostr.uno': { read: true, write: true },
  });
  return client;
}

describe('buildNip07Provider', () => {
  it('exposes the NIP-07 surface', () => {
    const provider = buildNip07Provider(makeClient());
    expect(typeof provider.getPublicKey).toBe('function');
    expect(typeof provider.signEvent).toBe('function');
    expect(typeof provider.getRelays).toBe('function');
    expect(typeof provider.nip04?.encrypt).toBe('function');
    expect(typeof provider.nip04?.decrypt).toBe('function');
    expect(typeof provider.nip44?.encrypt).toBe('function');
    expect(typeof provider.nip44?.decrypt).toBe('function');
  });

  it('getPublicKey triggers connect and returns hex', async () => {
    const client = makeClient();
    const provider = buildNip07Provider(client);
    const pk = await provider.getPublicKey();
    expect(pk).toBe(IDENTITY.pubkey);
    expect(client.connect).toHaveBeenCalledOnce();
  });

  it('signEvent calls client.signEvent after lazy connect', async () => {
    const client = makeClient();
    const provider = buildNip07Provider(client);
    const signed = await provider.signEvent({ kind: 1, content: 'hi', tags: [] });
    expect(signed.id).toBe('sig-id');
    expect(signed.kind).toBe(1);
    expect(client.connect).toHaveBeenCalledOnce();
  });

  it('reuses an existing session — no double connect', async () => {
    const client = makeClient();
    const provider = buildNip07Provider(client);
    await provider.getPublicKey();
    await provider.getPublicKey();
    await provider.signEvent({ kind: 1, content: 'x', tags: [] });
    expect(client.connect).toHaveBeenCalledOnce();
  });

  it('dedupes concurrent first-callers behind one connect promise', async () => {
    const client = makeClient();
    // Slow connect so the second caller arrives mid-flight.
    (client.connect as unknown as ReturnType<typeof vi.fn>).mockImplementation(
      async () =>
        new Promise<ConnectedIdentity>((resolve) => {
          setTimeout(() => {
            (client as unknown as { currentIdentity: ConnectedIdentity }).currentIdentity = IDENTITY;
            resolve(IDENTITY);
          }, 5);
        }),
    );
    const provider = buildNip07Provider(client);

    const [a, b, c] = await Promise.all([
      provider.getPublicKey(),
      provider.getPublicKey(),
      provider.signEvent({ kind: 1, content: 'hi', tags: [] }),
    ]);
    expect(a).toBe(IDENTITY.pubkey);
    expect(b).toBe(IDENTITY.pubkey);
    expect(c.kind).toBe(1);
    expect(client.connect).toHaveBeenCalledOnce();
  });

  it('nip04 encrypt/decrypt route through client', async () => {
    const client = makeClient();
    const provider = buildNip07Provider(client);
    expect(await provider.nip04!.encrypt('pk', 'plaintext')).toBe('enc-04');
    expect(await provider.nip04!.decrypt('pk', 'ciphertext')).toBe('dec-04');
    expect(client.nip04Encrypt).toHaveBeenCalledWith('pk', 'plaintext');
    expect(client.nip04Decrypt).toHaveBeenCalledWith('pk', 'ciphertext');
  });

  it('nip44 encrypt/decrypt route through client', async () => {
    const client = makeClient();
    const provider = buildNip07Provider(client);
    expect(await provider.nip44!.encrypt('pk', 'plaintext')).toBe('enc-44');
    expect(await provider.nip44!.decrypt('pk', 'ciphertext')).toBe('dec-44');
    expect(client.nip44Encrypt).toHaveBeenCalledWith('pk', 'plaintext');
    expect(client.nip44Decrypt).toHaveBeenCalledWith('pk', 'ciphertext');
  });

  it('getRelays does not trigger connect (advisory call)', async () => {
    const client = makeClient();
    const provider = buildNip07Provider(client);
    const relays = await provider.getRelays!();
    expect(relays).toEqual({
      'wss://relay.nostr.uno': { read: true, write: true },
    });
    expect(client.connect).not.toHaveBeenCalled();
  });
});

describe('isShim', () => {
  it('returns true for our provider', () => {
    expect(isShim(buildNip07Provider(makeClient()))).toBe(true);
  });
  it('returns false for foreign providers', () => {
    expect(isShim({ getPublicKey: async () => 'fake' })).toBe(false);
    expect(isShim(null)).toBe(false);
    expect(isShim(undefined)).toBe(false);
    expect(isShim('string')).toBe(false);
  });
});
