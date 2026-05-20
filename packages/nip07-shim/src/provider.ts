/**
 * Build the NIP-07 provider object backed by a single `UnoConnect` client.
 *
 * Lazy connection: the first call to any method that requires a remote
 * signer triggers `client.connect()`. Subsequent calls reuse the session.
 *
 * All concurrent first-callers share the same in-flight connect promise so
 * a flurry of `getPublicKey() + signEvent()` calls at app boot only opens
 * one modal.
 */

import type {
  ConnectedIdentity,
  SignedNostrEvent,
  UnoConnect,
  UnsignedNostrEvent,
} from '@nostr-uno/connect';
import type { Nip07Provider } from './types.js';

const SHIM_MARK: unique symbol = Symbol.for('@nostr-uno/connect-nip07-shim');

/**
 * Wraps `UnoConnect` in the NIP-07 shape.
 *
 * The returned provider is marked with a hidden Symbol so re-installs can
 * detect "this exact shim is already mounted".
 */
export function buildNip07Provider(client: UnoConnect): Nip07Provider {
  let pendingConnect: Promise<ConnectedIdentity> | null = null;

  const ensureConnected = async (): Promise<ConnectedIdentity> => {
    const existing = client.getConnectedIdentity();
    if (existing) return existing;
    if (pendingConnect) return pendingConnect;
    pendingConnect = client
      .connect()
      .finally(() => {
        pendingConnect = null;
      });
    return pendingConnect;
  };

  const provider: Nip07Provider = {
    async getPublicKey(): Promise<string> {
      const id = await ensureConnected();
      return id.pubkey;
    },

    async signEvent(event: UnsignedNostrEvent): Promise<SignedNostrEvent> {
      await ensureConnected();
      return client.signEvent(event);
    },

    async getRelays(): Promise<Record<string, { read: boolean; write: boolean }>> {
      // NIP-07 lets us return relays before pairing — they're advisory.
      return client.getRelays();
    },

    nip04: {
      async encrypt(pubkey: string, plaintext: string): Promise<string> {
        await ensureConnected();
        return client.nip04Encrypt(pubkey, plaintext);
      },
      async decrypt(pubkey: string, ciphertext: string): Promise<string> {
        await ensureConnected();
        return client.nip04Decrypt(pubkey, ciphertext);
      },
    },

    nip44: {
      async encrypt(pubkey: string, plaintext: string): Promise<string> {
        await ensureConnected();
        return client.nip44Encrypt(pubkey, plaintext);
      },
      async decrypt(pubkey: string, ciphertext: string): Promise<string> {
        await ensureConnected();
        return client.nip44Decrypt(pubkey, ciphertext);
      },
    },
  };

  // Hidden mark so installShim can recognise its own past work.
  Object.defineProperty(provider, SHIM_MARK, {
    value: true,
    enumerable: false,
    writable: false,
    configurable: false,
  });

  return provider;
}

/** Inspect whether an arbitrary object was produced by this shim. */
export function isShim(maybe: unknown): boolean {
  return (
    typeof maybe === 'object' &&
    maybe !== null &&
    (maybe as Record<symbol, unknown>)[SHIM_MARK] === true
  );
}
