/**
 * `<UnoConnectProvider>` — share a single `UnoConnect` client across a tree.
 *
 * Children resolve the client via `useUnoConnect()` (no args) or
 * `inject(unoConnectKey)`. Construct the provider with either:
 *   - `options` prop: provider owns the client lifecycle.
 *   - `client` prop:  caller owns it (useful for tests, SSR rehydration).
 */

import { defineComponent, h, onBeforeUnmount, provide, type PropType } from 'vue';
import { UnoConnect, type UnoConnectOptions } from '@nostr-uno/connect';
import { unoConnectKey } from './key.js';

export const UnoConnectProvider = defineComponent({
  name: 'UnoConnectProvider',
  props: {
    /** Construct a new client from these options (provider owns lifecycle). */
    options: {
      type: Object as PropType<UnoConnectOptions>,
      default: null,
    },
    /** Reuse an existing client (caller owns lifecycle). */
    client: {
      type: Object as PropType<UnoConnect>,
      default: null,
    },
  },
  setup(props, { slots }) {
    const owns = !props.client;
    const client: UnoConnect = props.client ?? new UnoConnect(props.options as UnoConnectOptions);

    provide(unoConnectKey, client);

    if (owns) {
      onBeforeUnmount(() => {
        void client.disconnect().catch(() => {
          /* best effort */
        });
      });
    }

    return () => h('div', { class: 'uno-connect-provider' }, slots.default?.());
  },
});
