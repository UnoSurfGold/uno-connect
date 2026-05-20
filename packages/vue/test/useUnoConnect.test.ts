/**
 * Tests for `useUnoConnect()` composable + `<UnoConnectProvider>`.
 *
 * We stub the network/signer layer by reaching into the constructed
 * `UnoConnect` instance and replacing its hot methods. This keeps the
 * tests fast and offline while still exercising the Vue reactivity
 * surface we ship.
 */

import { describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick } from 'vue';
import { mount } from '@vue/test-utils';
import {
  UnoConnect,
  type ConnectedIdentity,
  type SignedNostrEvent,
} from '@nostr-uno/connect';
import {
  UnoConnectProvider,
  unoConnectKey,
  useUnoConnect,
} from '../src/index.js';

function stubClient(client: UnoConnect, identity: ConnectedIdentity): void {
  // Bypass the real relay handshake. Mirror what client.connect() would
  // do on success: stash the identity and fire onIdentityChange.
  (client as unknown as { currentIdentity: ConnectedIdentity | null }).currentIdentity = null;
  vi.spyOn(client, 'connect').mockImplementation(async () => {
    (client as unknown as { currentIdentity: ConnectedIdentity | null }).currentIdentity = identity;
    (client as unknown as { notifyIdentityChange: (id: ConnectedIdentity | null) => void }).notifyIdentityChange(identity);
    return identity;
  });
  vi.spyOn(client, 'disconnect').mockImplementation(async () => {
    (client as unknown as { currentIdentity: ConnectedIdentity | null }).currentIdentity = null;
    (client as unknown as { notifyIdentityChange: (id: ConnectedIdentity | null) => void }).notifyIdentityChange(null);
  });
  vi.spyOn(client, 'signEvent').mockImplementation(async (template) => {
    return {
      id: 'fake-id',
      pubkey: identity.pubkey,
      sig: 'fake-sig',
      created_at: Math.floor(Date.now() / 1000),
      kind: template.kind,
      content: template.content,
      tags: template.tags,
    } satisfies SignedNostrEvent;
  });
  vi.spyOn(client, 'restoreSession').mockResolvedValue(null);
}

const SAMPLE: ConnectedIdentity = {
  pubkey: '8702178e8b264b78bc32d51b6bf22a1e3ac2e545f78240ebf1a5a8aad92f1c8f',
  npub: 'npub1supp0r5tye9h30pj65dkhu32rcav9e2977pyp6l35k524kf0rj8ss9swkd',
  name: 'Social',
  color: 'oklch(70% 0.18 55)',
};

describe('useUnoConnect (owned client)', () => {
  it('returns reactive identity, isConnected, and pending state', async () => {
    const captured: Record<string, unknown> = {};
    const Comp = defineComponent({
      setup() {
        const c = useUnoConnect({ appName: 'test-app' });
        stubClient(c.client, SAMPLE);
        captured.composable = c;
        return () => h('div');
      },
    });
    const wrapper = mount(Comp);
    const c = captured.composable as ReturnType<typeof useUnoConnect>;

    expect(c.identity.value).toBeNull();
    expect(c.isConnected.value).toBe(false);
    expect(c.isPending.value).toBe(false);

    const p = c.connect();
    expect(c.isPending.value).toBe(true);
    const id = await p;

    expect(id).toEqual(SAMPLE);
    expect(c.identity.value).toEqual(SAMPLE);
    expect(c.isConnected.value).toBe(true);
    expect(c.isPending.value).toBe(false);

    await c.disconnect();
    expect(c.identity.value).toBeNull();
    expect(c.isConnected.value).toBe(false);

    wrapper.unmount();
  });

  it('signEvent returns a signed event', async () => {
    const captured: Record<string, unknown> = {};
    const Comp = defineComponent({
      setup() {
        const c = useUnoConnect({ appName: 'test-app' });
        stubClient(c.client, SAMPLE);
        captured.composable = c;
        return () => h('div');
      },
    });
    mount(Comp);
    const c = captured.composable as ReturnType<typeof useUnoConnect>;
    await c.connect();
    const signed = await c.signEvent({ kind: 1, content: 'hi', tags: [] });
    expect(signed.pubkey).toBe(SAMPLE.pubkey);
    expect(signed.kind).toBe(1);
    expect(signed.content).toBe('hi');
  });

  it('captures errors into the reactive error ref', async () => {
    const captured: Record<string, unknown> = {};
    const Comp = defineComponent({
      setup() {
        const c = useUnoConnect({ appName: 'test-app' });
        vi.spyOn(c.client, 'connect').mockRejectedValue(new Error('boom'));
        captured.composable = c;
        return () => h('div');
      },
    });
    mount(Comp);
    const c = captured.composable as ReturnType<typeof useUnoConnect>;
    await expect(c.connect()).rejects.toThrow('boom');
    await nextTick();
    expect(c.error.value).not.toBeNull();
    expect(c.error.value?.code).toBe('unknown');
  });

  it('throws if no options and no provider', () => {
    const Comp = defineComponent({
      setup() {
        useUnoConnect();
        return () => h('div');
      },
    });
    expect(() => mount(Comp)).toThrow(/UnoConnectProvider/);
  });
});

describe('useUnoConnect (with provider)', () => {
  it('injects an ancestor-provided client', async () => {
    const sharedClient = new UnoConnect({ appName: 'shared' });
    stubClient(sharedClient, SAMPLE);

    const captured: Record<string, unknown> = {};
    const Child = defineComponent({
      setup() {
        const c = useUnoConnect();
        captured.composable = c;
        return () => h('div');
      },
    });
    const Root = defineComponent({
      setup() {
        return () =>
          h(
            UnoConnectProvider,
            { client: sharedClient },
            { default: () => h(Child) },
          );
      },
    });

    mount(Root);
    const c = captured.composable as ReturnType<typeof useUnoConnect>;
    expect(c.client).toBe(sharedClient);

    await c.connect();
    expect(c.identity.value).toEqual(SAMPLE);
  });

  it('provides via options when no client prop given', async () => {
    const captured: Record<string, unknown> = {};
    const Child = defineComponent({
      setup() {
        const c = useUnoConnect();
        captured.composable = c;
        return () => h('div');
      },
    });
    const Root = defineComponent({
      setup() {
        return () =>
          h(
            UnoConnectProvider,
            { options: { appName: 'from-options' } },
            { default: () => h(Child) },
          );
      },
    });

    mount(Root);
    const c = captured.composable as ReturnType<typeof useUnoConnect>;
    expect(c.client).toBeInstanceOf(UnoConnect);
  });
});

describe('unoConnectKey', () => {
  it('is exported and unique', () => {
    expect(typeof unoConnectKey).toBe('symbol');
  });
});
