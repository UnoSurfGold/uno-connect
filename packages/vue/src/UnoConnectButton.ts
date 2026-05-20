/**
 * `<UnoConnectButton>` — drop-in "Sign in with Uno" button.
 *
 * When not connected, shows the brand label and triggers pairing on click.
 * When connected, renders an avatar + identity name and triggers disconnect.
 *
 * Resolves its `UnoConnect` instance in this priority order:
 *   1. `client` prop
 *   2. `<UnoConnectProvider>` ancestor (via inject)
 *   3. `appName` prop (constructs a new owned client)
 */

import { computed, defineComponent, h, inject, type PropType } from 'vue';
import {
  UnoConnect,
  UnoConnectError,
  type NostrConnectPermission,
} from '@nostr-uno/connect';
import { bindClient } from './useUnoConnect.js';
import { unoConnectKey } from './key.js';

const FALLBACK_COLOR = 'oklch(70% 0.18 55)';

export const UnoConnectButton = defineComponent({
  name: 'UnoConnectButton',
  props: {
    appName: { type: String as PropType<string>, default: undefined },
    appUrl: { type: String as PropType<string>, default: undefined },
    appIcon: { type: String as PropType<string>, default: undefined },
    permissions: {
      type: Array as PropType<NostrConnectPermission[]>,
      default: undefined,
    },
    relays: { type: Array as PropType<string[]>, default: undefined },
    accentColor: { type: String as PropType<string>, default: FALLBACK_COLOR },
    label: { type: String as PropType<string>, default: 'Sign in with Uno' },
    disabled: { type: Boolean, default: false },
    client: { type: Object as PropType<UnoConnect>, default: null },
  },
  emits: {
    connect: (_identity: unknown) => true,
    disconnect: () => true,
    error: (_err: unknown) => true,
  },
  setup(props, { emit, slots }) {
    const provided = inject(unoConnectKey, null);

    let client: UnoConnect;
    let owns = false;
    if (props.client) {
      client = props.client;
    } else if (provided) {
      client = provided;
    } else if (props.appName) {
      client = new UnoConnect({
        appName: props.appName,
        appUrl: props.appUrl,
        appIcon: props.appIcon,
        permissions: props.permissions,
        relays: props.relays,
      });
      owns = true;
    } else {
      throw new UnoConnectError(
        'invalid_permission',
        '<UnoConnectButton> needs `appName`, `client`, or a parent <UnoConnectProvider>',
      );
    }

    const { identity, isConnected, isPending, connect, disconnect } = bindClient(client, owns);

    const color = computed(() => identity.value?.color ?? props.accentColor);
    const displayName = computed(() => {
      const id = identity.value;
      if (!id) return null;
      if (id.name) return id.name;
      return `${id.npub.slice(0, 12)}...`;
    });

    const onClick = async (): Promise<void> => {
      try {
        if (isConnected.value) {
          await disconnect();
          emit('disconnect');
        } else {
          const next = await connect();
          emit('connect', next);
        }
      } catch (err) {
        emit('error', err);
      }
    };

    return () => {
      const ring = identity.value?.color ?? color.value;
      const labelText = slots.default
        ? slots.default({ identity: identity.value, isConnected: isConnected.value })
        : isConnected.value && displayName.value
          ? displayName.value
          : props.label;

      return h(
        'button',
        {
          type: 'button',
          class: 'uno-connect-button',
          disabled: props.disabled || isPending.value,
          'data-connected': isConnected.value ? 'true' : 'false',
          'aria-busy': isPending.value ? 'true' : 'false',
          style: {
            '--uno-accent': ring,
          },
          onClick,
        },
        [
          identity.value?.avatar
            ? h('img', {
                src: identity.value.avatar,
                alt: identity.value.name ?? identity.value.npub,
                class: 'uno-connect-button__avatar',
                style: { boxShadow: `0 0 0 2px ${ring}` },
              })
            : null,
          h('span', { class: 'uno-connect-button__label' }, labelText as unknown as string),
        ],
      );
    };
  },
});
