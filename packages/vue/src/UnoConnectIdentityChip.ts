/**
 * `<UnoConnectIdentityChip>` — small avatar + name chip for headers/menus.
 *
 * Renders nothing when not connected (so callers can drop it in unconditionally).
 * Avatar gets an OKLCH ring in the identity's colour (Uno extension), falling
 * back to the brand colour.
 */

import { computed, defineComponent, h, type PropType } from 'vue';
import type { UnoConnect } from '@nostr-uno/connect';
import { bindClient, useUnoConnect } from './useUnoConnect.js';

const FALLBACK_COLOR = 'oklch(70% 0.18 55)';

export const UnoConnectIdentityChip = defineComponent({
  name: 'UnoConnectIdentityChip',
  props: {
    /** Existing client (overrides provider injection). */
    client: { type: Object as PropType<UnoConnect>, default: null },
    /** Truncate the npub to N chars when no name is present. */
    truncateAt: { type: Number, default: 12 },
    /** Fallback OKLCH colour when the identity has no `color`. */
    accentColor: { type: String, default: FALLBACK_COLOR },
  },
  setup(props) {
    const { identity } = props.client
      ? useUnoConnectFromClient(props.client)
      : useUnoConnect();

    const ring = computed(() => identity.value?.color ?? props.accentColor);
    const initials = computed(() => {
      const id = identity.value;
      if (!id) return '';
      const source = id.name ?? id.npub;
      return source.slice(0, 2).toUpperCase();
    });
    const label = computed(() => {
      const id = identity.value;
      if (!id) return '';
      if (id.name) return id.name;
      return `${id.npub.slice(0, props.truncateAt)}...`;
    });

    return () => {
      const id = identity.value;
      if (!id) return null;
      return h(
        'span',
        {
          class: 'uno-connect-chip',
          style: { '--uno-accent': ring.value },
          'data-pubkey': id.pubkey,
        },
        [
          id.avatar
            ? h('img', {
                src: id.avatar,
                alt: id.name ?? id.npub,
                class: 'uno-connect-chip__avatar',
                style: { boxShadow: `0 0 0 2px ${ring.value}` },
              })
            : h(
                'span',
                {
                  class: 'uno-connect-chip__avatar uno-connect-chip__avatar--placeholder',
                  style: {
                    boxShadow: `0 0 0 2px ${ring.value}`,
                    background: ring.value,
                  },
                },
                initials.value,
              ),
          h('span', { class: 'uno-connect-chip__name' }, label.value),
        ],
      );
    };
  },
});

function useUnoConnectFromClient(client: UnoConnect) {
  return bindClient(client, false);
}
