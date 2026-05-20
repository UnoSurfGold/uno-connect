/**
 * Tests for `<UnoConnectButton>` — emits, slot, prop validation, and
 * provider integration.
 */

import { describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';
import { mount } from '@vue/test-utils';
import { UnoConnect, type ConnectedIdentity } from '@nostr-uno/connect';
import { UnoConnectButton, UnoConnectProvider } from '../src/index.js';

function stubClient(client: UnoConnect, identity: ConnectedIdentity): void {
  vi.spyOn(client, 'connect').mockImplementation(async () => {
    (client as unknown as { currentIdentity: ConnectedIdentity | null }).currentIdentity = identity;
    (client as unknown as { notifyIdentityChange: (id: ConnectedIdentity | null) => void }).notifyIdentityChange(identity);
    return identity;
  });
  vi.spyOn(client, 'disconnect').mockImplementation(async () => {
    (client as unknown as { currentIdentity: ConnectedIdentity | null }).currentIdentity = null;
    (client as unknown as { notifyIdentityChange: (id: ConnectedIdentity | null) => void }).notifyIdentityChange(null);
  });
}

const SAMPLE: ConnectedIdentity = {
  pubkey: '8702178e8b264b78bc32d51b6bf22a1e3ac2e545f78240ebf1a5a8aad92f1c8f',
  npub: 'npub1supp0r5tye9h30pj65dkhu32rcav9e2977pyp6l35k524kf0rj8ss9swkd',
  name: 'Social',
  color: 'oklch(70% 0.18 55)',
};

describe('<UnoConnectButton>', () => {
  it('renders default label when not connected', () => {
    const client = new UnoConnect({ appName: 'test' });
    stubClient(client, SAMPLE);
    const wrapper = mount(UnoConnectButton, {
      props: { client },
    });
    expect(wrapper.text()).toContain('Sign in with Uno');
    expect(wrapper.attributes('data-connected')).toBe('false');
  });

  it('respects custom label prop', () => {
    const client = new UnoConnect({ appName: 'test' });
    stubClient(client, SAMPLE);
    const wrapper = mount(UnoConnectButton, {
      props: { client, label: 'Pair with Uno' },
    });
    expect(wrapper.text()).toContain('Pair with Uno');
  });

  it('emits connect with the identity on click', async () => {
    const client = new UnoConnect({ appName: 'test' });
    stubClient(client, SAMPLE);
    const wrapper = mount(UnoConnectButton, {
      props: { client },
    });
    await wrapper.find('button').trigger('click');
    await new Promise((r) => setTimeout(r, 0));
    expect(wrapper.emitted('connect')).toBeTruthy();
    expect(wrapper.emitted('connect')?.[0]?.[0]).toEqual(SAMPLE);
    expect(wrapper.attributes('data-connected')).toBe('true');
  });

  it('shows the identity name once connected', async () => {
    const client = new UnoConnect({ appName: 'test' });
    stubClient(client, SAMPLE);
    const wrapper = mount(UnoConnectButton, {
      props: { client },
    });
    await wrapper.find('button').trigger('click');
    await new Promise((r) => setTimeout(r, 0));
    expect(wrapper.text()).toContain('Social');
  });

  it('emits disconnect when clicked while connected', async () => {
    const client = new UnoConnect({ appName: 'test' });
    stubClient(client, SAMPLE);
    const wrapper = mount(UnoConnectButton, {
      props: { client },
    });
    await wrapper.find('button').trigger('click');
    await new Promise((r) => setTimeout(r, 0));
    await wrapper.find('button').trigger('click');
    await new Promise((r) => setTimeout(r, 0));
    expect(wrapper.emitted('disconnect')).toBeTruthy();
  });

  it('emits error if connect rejects', async () => {
    const client = new UnoConnect({ appName: 'test' });
    vi.spyOn(client, 'connect').mockRejectedValue(new Error('nope'));
    const wrapper = mount(UnoConnectButton, {
      props: { client },
    });
    await wrapper.find('button').trigger('click');
    await new Promise((r) => setTimeout(r, 0));
    expect(wrapper.emitted('error')).toBeTruthy();
  });

  it('throws if neither client, provider, nor appName is given', () => {
    expect(() => mount(UnoConnectButton)).toThrow(/UnoConnectProvider/);
  });

  it('constructs an owned client from appName', () => {
    const wrapper = mount(UnoConnectButton, {
      props: { appName: 'auto', permissions: ['sign_event:1'] },
    });
    expect(wrapper.text()).toContain('Sign in with Uno');
  });

  it('renders custom slot content', async () => {
    const client = new UnoConnect({ appName: 'test' });
    stubClient(client, SAMPLE);
    const Comp = defineComponent({
      setup() {
        return () =>
          h(
            UnoConnectButton,
            { client },
            {
              default: ({ isConnected }: { isConnected: boolean }) =>
                isConnected ? 'Connected!' : 'Click me',
            },
          );
      },
    });
    const wrapper = mount(Comp);
    expect(wrapper.text()).toContain('Click me');
  });

  it('uses provider-provided client', async () => {
    const client = new UnoConnect({ appName: 'provided' });
    stubClient(client, SAMPLE);
    const Root = defineComponent({
      setup() {
        return () =>
          h(
            UnoConnectProvider,
            { client },
            { default: () => h(UnoConnectButton, { 'data-test': 'btn' }) },
          );
      },
    });
    const wrapper = mount(Root);
    await wrapper.find('button').trigger('click');
    await new Promise((r) => setTimeout(r, 0));
    expect(wrapper.text()).toContain('Social');
  });
});
