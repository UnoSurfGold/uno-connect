/**
 * @nostr-uno/connect-svelte — Svelte 5 adapter for @nostr-uno/connect.
 *
 * @example
 * ```svelte
 * <script lang="ts">
 *   import { UnoConnectButton } from '@nostr-uno/connect-svelte';
 *
 *   function handleConnect(event: CustomEvent) {
 *     console.log('connected as', event.detail.npub);
 *   }
 * </script>
 *
 * <UnoConnectButton appName="My App" on:connect={handleConnect} />
 * ```
 */

export { default as UnoConnectButton } from './components/UnoConnectButton.svelte';
export { default as UnoConnectModal } from './components/UnoConnectModal.svelte';
export { default as UnoConnectIdentityChip } from './components/UnoConnectIdentityChip.svelte';

export { createUnoConnectStore, type UnoConnectStore, type UnoConnectStoreState } from './store.js';

// Re-export the most useful core types so consumers don't need a second import.
export type {
  ConnectedIdentity,
  NostrConnectPermission,
  UnoConnectOptions,
  UnsignedNostrEvent,
  SignedNostrEvent,
} from '@nostr-uno/connect';
export { UnoConnect, UnoConnectError } from '@nostr-uno/connect';
