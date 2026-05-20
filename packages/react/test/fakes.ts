/**
 * Test fixture for `<UnoConnectProvider>`.
 *
 * Constructs a real `UnoConnect` instance with the in-memory storage
 * adapter so the constructor + option plumbing run for real, then stubs
 * the network-touching methods (`connect`, `disconnect`, `signEvent`,
 * `restoreSession`) with `vi.spyOn` so tests are deterministic and
 * never hit a relay.
 *
 * Identity changes are delivered through the real `addIdentityListener`
 * API — tests call `emitIdentity()` which internally invokes
 * `notifyIdentityChange` via the stubbed `connect` / `disconnect`
 * implementations.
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
  /** Fire the identity-listener channel as if a real pairing happened. */
  emitIdentity: (identity: ConnectedIdentity | null) => void;
  spies: {
    connect: MockInstance<UnoConnect['connect']>;
    disconnect: MockInstance<UnoConnect['disconnect']>;
    signEvent: MockInstance<UnoConnect['signEvent']>;
    restoreSession: MockInstance<UnoConnect['restoreSession']>;
  };
}

let counter = 0;

/** Cast helper to drive the private listener notifier from tests. */
interface InternalNotifier {
  notifyIdentityChange(identity: ConnectedIdentity | null): void;
}

export function buildStubbedClient(
  overrides: Partial<UnoConnectOptions> = {},
): StubbedClient {
  let currentIdentity: ConnectedIdentity | null = null;

  const client = new UnoConnect({
    appName: 'Test App',
    storage: memoryStorage(),
    ...overrides,
  });

  // We need to fire identity changes through the same channel a real
  // pairing would — i.e. `notifyIdentityChange`. That method is private,
  // but reflectively callable via the prototype. We confine the cast to
  // this single helper so no `as any` leaks into the test bodies.
  const internal = client as unknown as InternalNotifier;

  const spies = {
    connect: vi.spyOn(client, 'connect').mockImplementation(async () => {
      const id: ConnectedIdentity =
        currentIdentity ?? { pubkey: 'a'.repeat(64), npub: 'npub1stub' };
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
      .mockImplementation(async (template: UnsignedNostrEvent): Promise<SignedNostrEvent> => {
        counter += 1;
        return {
          id: `stub-id-${counter}`,
          pubkey: template.pubkey ?? currentIdentity?.pubkey ?? 'stub-pubkey',
          kind: template.kind,
          content: template.content,
          tags: template.tags,
          created_at: template.created_at ?? Math.floor(Date.now() / 1000),
          sig: `fake-sig-${counter}`,
        };
      }),
    restoreSession: vi.spyOn(client, 'restoreSession').mockResolvedValue(null),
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
