'use client';

/**
 * Internal React context for the UnoConnect lifecycle.
 *
 * The context value mirrors what `useUnoConnect()` returns: the live
 * `UnoConnect` instance, plus the identity / error / pending state we
 * track in the provider's reducer.
 *
 * Kept in its own module so that consumers can `import { UnoConnectContext }`
 * for advanced cases (e.g. writing their own hook) without pulling in the
 * full provider component.
 */

import { createContext } from 'react';
import type {
  ConnectedIdentity,
  SignedNostrEvent,
  UnoConnect,
  UnoConnectError,
  UnsignedNostrEvent,
} from '@nostr-uno/connect';

/**
 * The shape returned by `useUnoConnect()` and exposed through the provider
 * context. We keep all dispatch-style operations as Promises so callers
 * can `await` them in event handlers.
 */
export interface UnoConnectContextValue {
  /** The underlying `UnoConnect` instance. Escape hatch for advanced use. */
  client: UnoConnect;
  /** The connected identity, or `null` when disconnected. */
  identity: ConnectedIdentity | null;
  /** Whether a connect / disconnect / sign call is currently in-flight. */
  pending: boolean;
  /** The last error from any operation, or `null` if the slate is clean. */
  error: UnoConnectError | Error | null;
  /** `true` iff the underlying client reports it has a live signer. */
  isConnected: boolean;
  /**
   * Open the pre-styled connect modal (QR + bunker paste). Resolves with
   * the connected identity. Internally calls `openConnectModal()` from
   * `@nostr-uno/connect/modal` so the modal lives in the browser only and
   * never ships in SSR HTML.
   */
  connect: () => Promise<ConnectedIdentity>;
  /** Disconnect, clear the local session, and reset identity to null. */
  disconnect: () => Promise<void>;
  /** Sign an event via the connected signer. Throws if not connected. */
  signEvent: (template: UnsignedNostrEvent) => Promise<SignedNostrEvent>;
}

export const UnoConnectContext = createContext<UnoConnectContextValue | null>(null);

// React DevTools display name.
UnoConnectContext.displayName = 'UnoConnectContext';
