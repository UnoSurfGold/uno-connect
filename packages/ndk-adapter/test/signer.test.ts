/**
 * Tests for `UnoNDKSigner`.
 *
 * We inject a real (but network-stubbed) `UnoConnect` via the
 * `{ client }` option so identity changes flow through the same
 * `addIdentityListener` channel a real pairing would use.
 */

import { describe, expect, it, vi } from 'vitest';
import { NDKUser } from '@nostr-dev-kit/ndk';

import { UnoNDKSigner } from '../src/signer.js';
import {
  ALICE_PUBKEY,
  BOB_PUBKEY,
  aliceIdentity,
  bobIdentity,
  buildStubbedClient,
} from './fakes.js';

describe('UnoNDKSigner — construction', () => {
  it('accepts UnoConnectOptions and constructs its own UnoConnect', () => {
    const signer = new UnoNDKSigner({ appName: 'Built-In Client' });
    expect(signer.unoClient).toBeDefined();
    expect(signer.unoClient.isConnected()).toBe(false);
  });

  it('accepts { client } to reuse an existing UnoConnect', () => {
    const stub = buildStubbedClient();
    const signer = new UnoNDKSigner({ client: stub.client });
    expect(signer.unoClient).toBe(stub.client);
  });

  it('seeds _user when the wrapped client is already paired', () => {
    const stub = buildStubbedClient();
    // Simulate a client that has already been restored (e.g.
    // restoreSession() ran before we wrapped it). We mock
    // getConnectedIdentity to return alice without flipping the
    // private currentIdentity field of the real UnoConnect.
    vi.spyOn(stub.client, 'getConnectedIdentity').mockReturnValue(aliceIdentity());
    const signer = new UnoNDKSigner({ client: stub.client });
    // userSync should now succeed without blockUntilReady().
    expect(signer.userSync).toBeInstanceOf(NDKUser);
    expect(signer.userSync.pubkey).toBe(ALICE_PUBKEY);
  });
});

describe('UnoNDKSigner — pubkey + userSync', () => {
  it('pubkey throws "Not ready" before pairing', () => {
    const stub = buildStubbedClient();
    const signer = new UnoNDKSigner({ client: stub.client });
    expect(() => signer.pubkey).toThrow(/Not ready/);
  });

  it('userSync throws "User not ready" before pairing', () => {
    const stub = buildStubbedClient();
    const signer = new UnoNDKSigner({ client: stub.client });
    expect(() => signer.userSync).toThrow(/User not ready/);
  });

  it('pubkey returns hex after pairing', async () => {
    const stub = buildStubbedClient();
    const signer = new UnoNDKSigner({ client: stub.client });
    await signer.blockUntilReady();
    expect(signer.pubkey).toBe(ALICE_PUBKEY);
  });
});

describe('UnoNDKSigner — blockUntilReady + user()', () => {
  it('blockUntilReady delegates to UnoConnect.connect and caches NDKUser', async () => {
    const stub = buildStubbedClient();
    const signer = new UnoNDKSigner({ client: stub.client });

    const user = await signer.blockUntilReady();
    expect(user).toBeInstanceOf(NDKUser);
    expect(user.pubkey).toBe(ALICE_PUBKEY);
    expect(stub.spies.connect).toHaveBeenCalledTimes(1);

    // Second call returns the cached user without re-connecting.
    const again = await signer.blockUntilReady();
    expect(again).toBe(user);
    expect(stub.spies.connect).toHaveBeenCalledTimes(1);
  });

  it('user() memoizes concurrent calls into a single pairing promise', async () => {
    const stub = buildStubbedClient();
    const signer = new UnoNDKSigner({ client: stub.client });

    const [u1, u2, u3] = await Promise.all([
      signer.user(),
      signer.user(),
      signer.user(),
    ]);

    expect(u1).toBe(u2);
    expect(u2).toBe(u3);
    expect(stub.spies.connect).toHaveBeenCalledTimes(1);
  });

  it('user() returns the cached user once resolved', async () => {
    const stub = buildStubbedClient();
    const signer = new UnoNDKSigner({ client: stub.client });

    const first = await signer.user();
    const second = await signer.user();
    expect(first).toBe(second);
  });
});

describe('UnoNDKSigner — sign()', () => {
  it('signs an NDK NostrEvent and returns the sig hex', async () => {
    const stub = buildStubbedClient();
    const signer = new UnoNDKSigner({ client: stub.client });
    await signer.blockUntilReady();

    const sig = await signer.sign({
      kind: 1,
      content: 'gm uno',
      tags: [['t', 'gm']],
      created_at: 1_700_000_000,
      pubkey: ALICE_PUBKEY,
    });

    expect(sig).toMatch(/^fake-sig-\d+$/);
    expect(stub.spies.signEvent).toHaveBeenCalledTimes(1);
    const arg = stub.spies.signEvent.mock.calls[0]?.[0];
    expect(arg?.kind).toBe(1);
    expect(arg?.content).toBe('gm uno');
    expect(arg?.tags).toEqual([['t', 'gm']]);
    expect(arg?.created_at).toBe(1_700_000_000);
    expect(arg?.pubkey).toBe(ALICE_PUBKEY);
  });

  it('forwards missing fields as undefined to UnoConnect defaults', async () => {
    const stub = buildStubbedClient();
    const signer = new UnoNDKSigner({ client: stub.client });
    await signer.blockUntilReady();

    // NDK NostrEvent has all fields optional.
    await signer.sign({});
    expect(stub.spies.signEvent).toHaveBeenCalledTimes(1);
    const arg = stub.spies.signEvent.mock.calls[0]?.[0];
    expect(arg?.kind).toBe(1);
    expect(arg?.content).toBe('');
    expect(arg?.tags).toEqual([]);
  });

  it('propagates sign errors from UnoConnect', async () => {
    const stub = buildStubbedClient();
    stub.spies.signEvent.mockRejectedValueOnce(new Error('user rejected'));
    const signer = new UnoNDKSigner({ client: stub.client });
    await signer.blockUntilReady();

    await expect(signer.sign({ kind: 1, content: 'x', tags: [] })).rejects.toThrow(
      'user rejected',
    );
  });
});

describe('UnoNDKSigner — encryption', () => {
  it('encryptionEnabled returns both nip04 and nip44 by default', async () => {
    const signer = new UnoNDKSigner({ appName: 'Enc Test' });
    expect(await signer.encryptionEnabled()).toEqual(['nip04', 'nip44']);
  });

  it('encryptionEnabled filters when a specific scheme is asked', async () => {
    const signer = new UnoNDKSigner({ appName: 'Enc Test' });
    expect(await signer.encryptionEnabled('nip04')).toEqual(['nip04']);
    expect(await signer.encryptionEnabled('nip44')).toEqual(['nip44']);
  });

  it('encryptionEnabled returns [] for unknown schemes', async () => {
    const signer = new UnoNDKSigner({ appName: 'Enc Test' });
    // Cast to the union via a known scheme then re-cast via unknown — we
    // never use `as any`; this is a normal scheme-narrowing test.
    const result = await signer.encryptionEnabled('nip49' as 'nip04');
    expect(result).toEqual([]);
  });

  it('encrypt defaults to nip44', async () => {
    const stub = buildStubbedClient();
    const signer = new UnoNDKSigner({ client: stub.client });
    const recipient = new NDKUser({ pubkey: BOB_PUBKEY });

    const out = await signer.encrypt(recipient, 'hello');
    expect(out).toBe(`nip44(${BOB_PUBKEY}):hello`);
    expect(stub.spies.nip44Encrypt).toHaveBeenCalledWith(BOB_PUBKEY, 'hello');
    expect(stub.spies.nip04Encrypt).not.toHaveBeenCalled();
  });

  it('encrypt routes nip04 to UnoConnect.nip04Encrypt', async () => {
    const stub = buildStubbedClient();
    const signer = new UnoNDKSigner({ client: stub.client });
    const recipient = new NDKUser({ pubkey: BOB_PUBKEY });

    const out = await signer.encrypt(recipient, 'legacy', 'nip04');
    expect(out).toBe(`nip04(${BOB_PUBKEY}):legacy`);
    expect(stub.spies.nip04Encrypt).toHaveBeenCalledWith(BOB_PUBKEY, 'legacy');
  });

  it('encrypt throws for unsupported schemes', async () => {
    const stub = buildStubbedClient();
    const signer = new UnoNDKSigner({ client: stub.client });
    const recipient = new NDKUser({ pubkey: BOB_PUBKEY });

    await expect(
      signer.encrypt(recipient, 'x', 'nip49' as 'nip04'),
    ).rejects.toThrow(/not supported/);
  });

  it('decrypt defaults to nip44', async () => {
    const stub = buildStubbedClient();
    const signer = new UnoNDKSigner({ client: stub.client });
    const sender = new NDKUser({ pubkey: BOB_PUBKEY });

    const out = await signer.decrypt(sender, 'ct');
    expect(out).toBe(`clear44(${BOB_PUBKEY}):ct`);
    expect(stub.spies.nip44Decrypt).toHaveBeenCalledWith(BOB_PUBKEY, 'ct');
  });

  it('decrypt routes nip04 to UnoConnect.nip04Decrypt', async () => {
    const stub = buildStubbedClient();
    const signer = new UnoNDKSigner({ client: stub.client });
    const sender = new NDKUser({ pubkey: BOB_PUBKEY });

    const out = await signer.decrypt(sender, 'legacy-ct', 'nip04');
    expect(out).toBe(`clear04(${BOB_PUBKEY}):legacy-ct`);
    expect(stub.spies.nip04Decrypt).toHaveBeenCalledWith(BOB_PUBKEY, 'legacy-ct');
  });

  it('decrypt throws for unsupported schemes', async () => {
    const stub = buildStubbedClient();
    const signer = new UnoNDKSigner({ client: stub.client });
    const sender = new NDKUser({ pubkey: BOB_PUBKEY });

    await expect(
      signer.decrypt(sender, 'x', 'nip49' as 'nip04'),
    ).rejects.toThrow(/not supported/);
  });
});

describe('UnoNDKSigner — relays()', () => {
  it('returns [] when no NDK instance is passed', async () => {
    const signer = new UnoNDKSigner({ appName: 'Relay Test' });
    expect(await signer.relays()).toEqual([]);
  });

  it('resolves relays through ndk.pool.getRelay when ndk is passed', async () => {
    const stub = buildStubbedClient({
      relays: ['wss://r1.example', 'wss://r2.example'],
    });
    const signer = new UnoNDKSigner({ client: stub.client });

    const fakeRelays = new Map<string, { url: string }>();
    const fakeNdk = {
      pool: {
        getRelay(url: string, _connect: boolean, _create: boolean) {
          let relay = fakeRelays.get(url);
          if (!relay) {
            relay = { url };
            fakeRelays.set(url, relay);
          }
          return relay;
        },
      },
    };
    // Cast just at the boundary — the test fixture mimics the
    // ndk.pool.getRelay surface we actually call.
    const relays = await signer.relays(fakeNdk as unknown as Parameters<typeof signer.relays>[0]);
    expect(relays.map((r) => (r as { url: string }).url).sort()).toEqual([
      'wss://r1.example',
      'wss://r2.example',
    ]);
  });

  it('drops relays whose pool.getRelay returns falsy', async () => {
    const stub = buildStubbedClient({ relays: ['wss://only-one.example'] });
    const signer = new UnoNDKSigner({ client: stub.client });
    const fakeNdk = {
      pool: { getRelay: () => undefined },
    };
    const relays = await signer.relays(fakeNdk as unknown as Parameters<typeof signer.relays>[0]);
    expect(relays).toEqual([]);
  });
});

describe('UnoNDKSigner — toPayload', () => {
  it('returns a non-restorable token tagged "uno"', () => {
    const signer = new UnoNDKSigner({ appName: 'Payload Test' });
    const payload = signer.toPayload();
    expect(JSON.parse(payload)).toEqual({ type: 'uno', payload: '' });
  });
});

describe('UnoNDKSigner — identity-change listener (NDK-003)', () => {
  it('updates userSync + pubkey when the wrapped client switches identity', async () => {
    const stub = buildStubbedClient();
    const signer = new UnoNDKSigner({ client: stub.client });
    await signer.blockUntilReady();
    expect(signer.userSync.pubkey).toBe(ALICE_PUBKEY);

    // User switches identity in Uno; the listener fires.
    stub.emitIdentity(bobIdentity());

    expect(signer.pubkey).toBe(BOB_PUBKEY);
    expect(signer.userSync.pubkey).toBe(BOB_PUBKEY);
  });

  it('clears userSync when the wrapped client disconnects', async () => {
    const stub = buildStubbedClient();
    const signer = new UnoNDKSigner({ client: stub.client });
    await signer.blockUntilReady();
    expect(signer.userSync.pubkey).toBe(ALICE_PUBKEY);

    stub.emitIdentity(null);

    expect(() => signer.userSync).toThrow(/User not ready/);
    expect(() => signer.pubkey).toThrow(/Not ready/);
  });

  it('after a switch, the next user() returns the NEW NDKUser (not cached)', async () => {
    const stub = buildStubbedClient();
    const signer = new UnoNDKSigner({ client: stub.client });
    const aliceUser = await signer.user();
    expect(aliceUser.pubkey).toBe(ALICE_PUBKEY);

    stub.emitIdentity(bobIdentity());

    const bobUser = await signer.user();
    expect(bobUser.pubkey).toBe(BOB_PUBKEY);
    expect(bobUser).not.toBe(aliceUser);
  });

  it('onIdentityChange returns an unsub fn that detaches the consumer listener', () => {
    const stub = buildStubbedClient();
    const signer = new UnoNDKSigner({ client: stub.client });
    const consumer = vi.fn();

    const unsub = signer.onIdentityChange(consumer);
    stub.emitIdentity(aliceIdentity());
    expect(consumer).toHaveBeenCalledTimes(1);

    unsub();
    stub.emitIdentity(bobIdentity());
    expect(consumer).toHaveBeenCalledTimes(1);
  });
});

describe('UnoNDKSigner — dispose() + disconnect()', () => {
  it('dispose() detaches the listener and clears local user', async () => {
    const stub = buildStubbedClient();
    const signer = new UnoNDKSigner({ client: stub.client });
    await signer.blockUntilReady();
    expect(signer.userSync.pubkey).toBe(ALICE_PUBKEY);

    await signer.dispose();

    expect(() => signer.userSync).toThrow();
    // Subsequent emits MUST NOT re-populate _user (listener gone).
    stub.emitIdentity(bobIdentity());
    expect(() => signer.userSync).toThrow();
    // The wrapped client was NOT disconnected by default.
    expect(stub.spies.disconnect).not.toHaveBeenCalled();
  });

  it('dispose({ disconnect: true }) tears down the wrapped client too', async () => {
    const stub = buildStubbedClient();
    const signer = new UnoNDKSigner({ client: stub.client });
    await signer.blockUntilReady();

    await signer.dispose({ disconnect: true });

    expect(stub.spies.disconnect).toHaveBeenCalledTimes(1);
  });

  it('disconnect() forwards to UnoConnect.disconnect', async () => {
    const stub = buildStubbedClient();
    const signer = new UnoNDKSigner({ client: stub.client });
    await signer.blockUntilReady();

    await signer.disconnect();

    expect(stub.spies.disconnect).toHaveBeenCalledTimes(1);
  });
});
