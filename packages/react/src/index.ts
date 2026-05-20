/**
 * @nostr-uno/connect-react — React adapter for @nostr-uno/connect.
 *
 * SSR-safe. `'use client'` is banner-injected at build time so Next.js App
 * Router treats these as client components. Works with React 18 and 19.
 *
 * @example
 * ```tsx
 * import { UnoConnectProvider, UnoConnectButton, useUnoConnect } from '@nostr-uno/connect-react';
 *
 * function App() {
 *   return (
 *     <UnoConnectProvider appName="My App" permissions={['sign_event:1']}>
 *       <UnoConnectButton />
 *     </UnoConnectProvider>
 *   );
 * }
 * ```
 */

export { UnoConnectProvider, type UnoConnectProviderProps } from './UnoConnectProvider.js';
export { useUnoConnect } from './useUnoConnect.js';
export { UnoConnectContext, type UnoConnectContextValue } from './context.js';
export { UnoConnectButton, type UnoConnectButtonProps } from './UnoConnectButton.js';
export {
  UnoConnectIdentityChip,
  type UnoConnectIdentityChipProps,
} from './UnoConnectIdentityChip.js';

// Re-export commonly used types from core so apps don't need a second import.
export type {
  ConnectedIdentity,
  NostrConnectPermission,
  SignedNostrEvent,
  UnoConnectOptions,
  UnsignedNostrEvent,
  UnoConnectErrorCode,
} from '@nostr-uno/connect';
export { UnoConnect, UnoConnectError } from '@nostr-uno/connect';
