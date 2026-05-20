/**
 * @nostr-uno/connect-vue — Vue 3 adapter for `@nostr-uno/connect`.
 *
 * @example
 * ```ts
 * // main.ts
 * import { createApp } from 'vue';
 * import App from './App.vue';
 * createApp(App).mount('#app');
 *
 * // App.vue (script setup)
 * import { UnoConnectButton, useUnoConnect } from '@nostr-uno/connect-vue';
 * const { identity, signEvent } = useUnoConnect({ appName: 'My App' });
 * ```
 */

export { UnoConnectButton } from './UnoConnectButton.js';
export { UnoConnectProvider } from './UnoConnectProvider.js';
export { UnoConnectIdentityChip } from './UnoConnectIdentityChip.js';
export { useUnoConnect } from './useUnoConnect.js';
export { unoConnectKey } from './key.js';

export type {
  ConnectedIdentity,
  NostrConnectPermission,
  SignedNostrEvent,
  UnoConnectButtonProps,
  UnoConnectError,
  UnoConnectErrorCode,
  UnoConnectOptions,
  UnsignedNostrEvent,
  UseUnoConnectReturn,
} from './types.js';
