/**
 * `createUnoConnectStore()` — a small reactive store wrapping a
 * `UnoConnect` instance. Subscribe with `$store` syntax to track the
 * connected identity in your UI.
 *
 * Multi-instance safe: callers pass their own `appName`, so two host
 * components on the same page with different app names get isolated
 * stores. The underlying core SDK persists per-`appName` to storage.
 *
 * SSR-safe: on the server (no `window`), the store returns the initial
 * `{ identity: null, status: 'idle' }` shape and never touches the DOM.
 * Components should call `store.restore()` from `onMount` for hydration.
 */

import { writable, type Readable } from 'svelte/store';
import {
  UnoConnect,
  type ConnectedIdentity,
  type UnoConnectOptions,
  type UnsignedNostrEvent,
  type SignedNostrEvent,
} from '@nostr-uno/connect';
import { BROWSER } from './internal/browser.js';

export type UnoConnectStatus =
  | 'idle'
  | 'restoring'
  | 'connecting'
  | 'connected'
  | 'error';

export interface UnoConnectStoreState {
  identity: ConnectedIdentity | null;
  status: UnoConnectStatus;
  error: Error | null;
}

export interface UnoConnectStore extends Readable<UnoConnectStoreState> {
  /** The underlying `UnoConnect` client, for advanced use. */
  readonly client: UnoConnect;
  /** Open the pre-styled modal and pair. Returns the connected identity. */
  connect(): Promise<ConnectedIdentity>;
  /** Disconnect and clear the persisted session. */
  disconnect(): Promise<void>;
  /** Re-pair with a different identity (delegates to core). */
  switchIdentity(): Promise<ConnectedIdentity>;
  /** Sign an event via the connected signer. */
  signEvent(template: UnsignedNostrEvent): Promise<SignedNostrEvent>;
  /** Attempt to restore a prior session from storage. */
  restore(): Promise<ConnectedIdentity | null>;
}

/**
 * Create a Svelte store bound to a fresh `UnoConnect` instance.
 *
 * @example
 * ```ts
 * import { createUnoConnectStore } from '@nostr-uno/connect-svelte';
 *
 * export const uno = createUnoConnectStore({
 *   appName: 'My App',
 *   permissions: ['sign_event:1'],
 * });
 * ```
 */
export function createUnoConnectStore(
  options: UnoConnectOptions,
): UnoConnectStore {
  const initial: UnoConnectStoreState = {
    identity: null,
    status: 'idle',
    error: null,
  };

  const inner = writable<UnoConnectStoreState>(initial);

  // Wrap onIdentityChange so the store always reflects the latest identity.
  const userOnChange = options.onIdentityChange;
  const client = new UnoConnect({
    ...options,
    onIdentityChange(identity) {
      inner.update((s) => ({
        ...s,
        identity,
        status: identity ? 'connected' : 'idle',
        error: identity ? null : s.error,
      }));
      userOnChange?.(identity);
    },
  });

  async function connect(): Promise<ConnectedIdentity> {
    if (!BROWSER) {
      throw new Error('connect() can only be called in the browser');
    }
    inner.update((s) => ({ ...s, status: 'connecting', error: null }));
    try {
      const { openConnectModal } = await import('@nostr-uno/connect/modal');
      const identity = await openConnectModal(client);
      // onIdentityChange has already fired; just return.
      return identity;
    } catch (err) {
      const e = err instanceof Error ? err : new Error(String(err));
      inner.update((s) => ({ ...s, status: 'error', error: e }));
      throw e;
    }
  }

  async function disconnect(): Promise<void> {
    await client.disconnect();
    // onIdentityChange(null) fires inside disconnect.
  }

  async function switchIdentity(): Promise<ConnectedIdentity> {
    if (!BROWSER) {
      throw new Error('switchIdentity() can only be called in the browser');
    }
    await client.disconnect();
    return connect();
  }

  function signEvent(template: UnsignedNostrEvent): Promise<SignedNostrEvent> {
    return client.signEvent(template);
  }

  async function restore(): Promise<ConnectedIdentity | null> {
    if (!BROWSER) return null;
    inner.update((s) => ({ ...s, status: 'restoring', error: null }));
    try {
      const restored = await client.restoreSession();
      // onIdentityChange fires inside restoreSession when successful.
      if (!restored) {
        inner.update((s) => ({ ...s, status: 'idle' }));
      }
      return restored;
    } catch (err) {
      const e = err instanceof Error ? err : new Error(String(err));
      inner.update((s) => ({ ...s, status: 'error', error: e }));
      return null;
    }
  }

  return {
    subscribe: inner.subscribe,
    client,
    connect,
    disconnect,
    switchIdentity,
    signEvent,
    restore,
  };
}
