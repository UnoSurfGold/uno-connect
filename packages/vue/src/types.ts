/**
 * Public types for @nostr-uno/connect-vue.
 *
 * Re-exports the core types and adds Vue-specific composable/component
 * shapes so app code can `import type { UseUnoConnectReturn } from '@nostr-uno/connect-vue'`.
 */

import type { ComputedRef, Ref } from 'vue';
import type {
  ConnectedIdentity,
  SignedNostrEvent,
  UnoConnect,
  UnoConnectError,
  UnoConnectOptions,
  UnsignedNostrEvent,
} from '@nostr-uno/connect';

export type {
  ConnectedIdentity,
  NostrConnectPermission,
  SignedNostrEvent,
  UnoConnectError,
  UnoConnectErrorCode,
  UnoConnectOptions,
  UnsignedNostrEvent,
} from '@nostr-uno/connect';

/**
 * Reactive state + actions returned from {@link useUnoConnect}.
 *
 * All `Ref`s are reactive; `signEvent`/`connect`/`disconnect` are stable
 * function identities safe to use in `@click` handlers.
 */
export interface UseUnoConnectReturn {
  /** The connected identity, or `null`. Reactive. */
  identity: Ref<ConnectedIdentity | null>;
  /** `true` once a connect handshake has completed. Reactive. */
  isConnected: ComputedRef<boolean>;
  /** `true` while a connect/disconnect/sign call is in flight. Reactive. */
  isPending: Ref<boolean>;
  /** The last error from any SDK call, or `null`. Reactive. */
  error: Ref<UnoConnectError | null>;
  /** Begin pairing. Optionally pass a `bunker://` URI. */
  connect: (opts?: { bunkerURI?: string; signal?: AbortSignal }) => Promise<ConnectedIdentity>;
  /** Sign an event via the connected signer. */
  signEvent: (template: UnsignedNostrEvent) => Promise<SignedNostrEvent>;
  /** Disconnect and clear local session. */
  disconnect: () => Promise<void>;
  /** Restore a persisted session from storage; returns `null` if none. */
  restoreSession: () => Promise<ConnectedIdentity | null>;
  /** Underlying `UnoConnect` instance. Escape hatch for advanced flows. */
  client: UnoConnect;
}

/** Props accepted by `<UnoConnectButton>`. */
export interface UnoConnectButtonProps {
  /** Required when the button creates its own client (no provider in tree). */
  appName?: string;
  /** Optional app URL forwarded to `UnoConnect`. */
  appUrl?: string;
  /** Optional app icon URL forwarded to `UnoConnect`. */
  appIcon?: string;
  /** Permissions forwarded to `UnoConnect`. */
  permissions?: UnoConnectOptions['permissions'];
  /** Optional relays override forwarded to `UnoConnect`. */
  relays?: string[];
  /** Optional accent OKLCH colour, used when no identity colour is known. */
  accentColor?: string;
  /** Label override when not connected. Default: "Sign in with Uno". */
  label?: string;
  /** Disable the button. */
  disabled?: boolean;
  /** Existing `UnoConnect` instance to reuse instead of creating one. */
  client?: UnoConnect;
}
