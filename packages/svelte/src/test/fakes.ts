/**
 * Test doubles for `UnoConnect` and the lazy-imported modal module.
 *
 * We use `vi.mock('@nostr-uno/connect')` in individual tests so each
 * spec can configure its own behavior. These factories produce
 * consistent fakes.
 */

import { vi } from 'vitest';
import type { ConnectedIdentity, UnsignedNostrEvent } from '@nostr-uno/connect';

export const sampleIdentity: ConnectedIdentity = {
  pubkey: '8702178e8b264b78bc32d51b6bf22a1e3ac2e545f78240ebf1a5a8aad92f1c8f',
  npub: 'npub1supp0r5tye9h30pj65dkhu32rcav9e2977pyp6l35k524kf0rj8ss9swkd',
  name: 'Social',
  color: 'oklch(70% 0.18 55)',
};

export interface FakeUnoConnect {
  connect: ReturnType<typeof vi.fn>;
  disconnect: ReturnType<typeof vi.fn>;
  signEvent: ReturnType<typeof vi.fn>;
  restoreSession: ReturnType<typeof vi.fn>;
  switchIdentity: ReturnType<typeof vi.fn>;
  buildConnectURI: ReturnType<typeof vi.fn>;
  options: { onIdentityChange?: (id: ConnectedIdentity | null) => void };
}

export function makeFakeUnoConnect(identity: ConnectedIdentity | null = null): FakeUnoConnect {
  const fake: FakeUnoConnect = {
    options: {},
    connect: vi.fn(async () => {
      fake.options.onIdentityChange?.(sampleIdentity);
      return sampleIdentity;
    }),
    disconnect: vi.fn(async () => {
      fake.options.onIdentityChange?.(null);
    }),
    signEvent: vi.fn(async (template: UnsignedNostrEvent) => ({
      id: 'fakeid',
      pubkey: sampleIdentity.pubkey,
      kind: template.kind,
      content: template.content,
      tags: template.tags,
      created_at: template.created_at ?? Math.floor(Date.now() / 1000),
      sig: 'fakesig',
    })),
    restoreSession: vi.fn(async () => {
      if (identity) fake.options.onIdentityChange?.(identity);
      return identity;
    }),
    switchIdentity: vi.fn(async () => sampleIdentity),
    buildConnectURI: vi.fn(() => ({
      uri: 'nostrconnect://abc',
      clientPubkey: 'pub',
      relays: ['wss://relay.nostr.uno'],
      secret: 's',
    })),
  };
  return fake;
}
