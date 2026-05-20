/**
 * Test fixture for `UnoNDKSigner`.
 *
 * We construct a real `UnoConnect` with the in-memory storage adapter
 * (so the constructor + option plumbing run for real), then stub the
 * network-touching surface (`connect`, `disconnect`, `signEvent`,
 * `nip04Encrypt`/`Decrypt`, `nip44Encrypt`/`Decrypt`) with `vi.spyOn`
 * so the tests are fully deterministic and never touch a relay.
 *
 * Identity changes are delivered through the real `addIdentityListener`
 * channel — `emitIdentity()` invokes the private `notifyIdentityChange`
 * via a single locally-scoped cast (no `as any` leaks into test bodies).
 */

import { vi, type MockInstance } from 'vitest';
import {
  UnoConnect,
  memoryStorage,
  type ConnectedIdentity,
  type SignedNostrEvent,
  type UnoConnectOptions,
  type UnsignedNostrEvent,
} from '@nostr-uno/connect';

export interface StubbedClient {
  client: UnoConnect;
  emitIdentity: (identity: ConnectedIdentity | null) => void;
  spies: {
    connect: MockInstance<UnoConnect['connect']>;
    disconnect: MockInstance<UnoConnect['disconnect']>;
    signEvent: MockInstance<UnoConnect['signEvent']>;
    nip04Encrypt: MockInstance<UnoConnect['nip04Encrypt']>;
    nip04Decrypt: MockInstance<UnoConnect['nip04Decrypt']>;
    nip44Encrypt: MockInstance<UnoConnect['nip44Encrypt']>;
    nip44Decrypt: MockInstance<UnoConnect['nip44Decrypt']>;
  };
}

interface InternalNotifier {
  notifyIdentityChange(identity: ConnectedIdentity | null): void;
}

let counter = 0;

export const ALICE_PUBKEY = 'a'.repeat(64);
export const BOB_PUBKEY = 'b'.repeat(64);

export function aliceIdentity(): ConnectedIdentity {
  return {
    pubkey: ALICE_PUBKEY,
    npub: 'npub1stubalice',
    name: 'Social',
    color: 'oklch(70% 0.18 55)',
  };
}

export function bobIdentity(): ConnectedIdentity {
  return {
    pubkey: BOB_PUBKEY,
    npub: 'npub1stubbob',
    name: 'Work',
    color: 'oklch(70% 0.15 250)',
  };
}

export function buildStubbedClient(
  overrides: Partial<UnoConnectOptions> = {},
): StubbedClient {
  let currentIdentity: ConnectedIdentity | null = null;

  const client = new UnoConnect({
    appName: 'NDK Test App',
    storage: memoryStorage(),
    ...overrides,
  });

  const internal = client as unknown as InternalNotifier;

  const spies = {
    connect: vi.spyOn(client, 'connect').mockImplementation(async () => {
      const id = currentIdentity ?? aliceIdentity();
      currentIdentity = id;
      internal.notifyIdentityChange(id);
      return id;
    }),
    disconnect: vi.spyOn(client, 'disconnect').mockImplementation(async () => {
      currentIdentity = null;
      internal.notifyIdentityChange(null);
    }),
    signEvent: vi
      .spyOn(client, 'signEvent')
      .mockImplementation(
        async (template: UnsignedNostrEvent): Promise<SignedNostrEvent> => {
          counter += 1;
          return {
            id: `stub-id-${counter}`,
            pubkey: template.pubkey ?? currentIdentity?.pubkey ?? ALICE_PUBKEY,
            kind: template.kind,
            content: template.content,
            tags: template.tags,
            created_at: template.created_at ?? Math.floor(Date.now() / 1000),
            sig: `fake-sig-${counter}`,
          };
        },
      ),
    nip04Encrypt: vi
      .spyOn(client, 'nip04Encrypt')
      .mockImplementation(async (pubkey, plaintext) => `nip04(${pubkey}):${plaintext}`),
    nip04Decrypt: vi
      .spyOn(client, 'nip04Decrypt')
      .mockImplementation(async (pubkey, ciphertext) => `clear04(${pubkey}):${ciphertext}`),
    nip44Encrypt: vi
      .spyOn(client, 'nip44Encrypt')
      .mockImplementation(async (pubkey, plaintext) => `nip44(${pubkey}):${plaintext}`),
    nip44Decrypt: vi
      .spyOn(client, 'nip44Decrypt')
      .mockImplementation(async (pubkey, ciphertext) => `clear44(${pubkey}):${ciphertext}`),
  };

  return {
    client,
    emitIdentity: (identity) => {
      currentIdentity = identity;
      internal.notifyIdentityChange(identity);
    },
    spies,
  };
}
