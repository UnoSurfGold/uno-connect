/**
 * Tests for `<UnoConnectIdentityChip>` — render-when-connected behaviour
 * and avatar/initials/name rendering.
 */

import { describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick } from 'vue';
import { mount } from '@vue/test-utils';
import { UnoConnect, type ConnectedIdentity } from '@nostr-uno/connect';
import { UnoConnectIdentityChip, UnoConnectProvider } from '../src/index.js';

const WITH_NAME: ConnectedIdentity = {
  pubkey: 'a'.repeat(64),
  npub: 'npub1xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
  name: 'Social',
  color: 'oklch(70% 0.18 55)',
};

const ANON: ConnectedIdentity = {
  pubkey: 'b'.repeat(64),
  npub: 'npub1yyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyy',
};

function connectedClient(identity: ConnectedIdentity | null): UnoConnect {
  const c = new UnoConnect({ appName: 'chip-test' });
  (c as unknown as { currentIdentity: ConnectedIdentity | null }).currentIdentity = identity;
  vi.spyOn(c, 'connect').mockResolvedValue(identity ?? WITH_NAME);
  vi.spyOn(c, 'disconnect').mockResolvedValue();
  return c;
}

describe('<UnoConnectIdentityChip>', () => {
  it('renders nothing when not connected', () => {
    const client = connectedClient(null);
    const wrapper = mount(UnoConnectIdentityChip, { props: { client } });
    expect(wrapper.html()).toBe('');
    expect(wrapper.find('.uno-connect-chip').exists()).toBe(false);
  });

  it('renders the identity name when present', () => {
    const client = connectedClient(WITH_NAME);
    const wrapper = mount(UnoConnectIdentityChip, { props: { client } });
    expect(wrapper.text()).toContain('Social');
  });

  it('renders a truncated npub when no name', () => {
    const client = connectedClient(ANON);
    const wrapper = mount(UnoConnectIdentityChip, {
      props: { client, truncateAt: 10 },
    });
    expect(wrapper.text()).toContain('npub1yyyyy...');
  });

  it('exposes pubkey as data attribute', () => {
    const client = connectedClient(WITH_NAME);
    const wrapper = mount(UnoConnectIdentityChip, { props: { client } });
    expect(wrapper.attributes('data-pubkey')).toBe(WITH_NAME.pubkey);
  });

  it('uses identity color as accent', () => {
    const client = connectedClient(WITH_NAME);
    const wrapper = mount(UnoConnectIdentityChip, { props: { client } });
    expect(wrapper.attributes('style')).toContain('oklch(70% 0.18 55)');
  });

  it('falls back to accentColor when identity has none', () => {
    const client = connectedClient(ANON);
    const wrapper = mount(UnoConnectIdentityChip, {
      props: { client, accentColor: 'oklch(80% 0.2 200)' },
    });
    expect(wrapper.attributes('style')).toContain('oklch(80% 0.2 200)');
  });

  it('works via provider injection', async () => {
    const client = connectedClient(WITH_NAME);
    const Root = defineComponent({
      setup() {
        return () =>
          h(
            UnoConnectProvider,
            { client },
            { default: () => h(UnoConnectIdentityChip) },
          );
      },
    });
    const wrapper = mount(Root);
    await nextTick();
    expect(wrapper.text()).toContain('Social');
  });
});
