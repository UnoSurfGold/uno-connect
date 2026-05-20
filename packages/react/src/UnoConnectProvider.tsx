'use client';

/**
 * <UnoConnectProvider> — creates and owns a single `UnoConnect` instance
 * for the subtree, and publishes its state via React context.
 *
 * SSR notes:
 *   - The `'use client'` directive at the top of this file is preserved by
 *     tsup so Next.js App Router treats this as a client component.
 *   - `new UnoConnect()` runs inside a `useState` initializer so it never
 *     runs on the server and never re-runs on re-renders.
 *   - `restoreSession()` fires from a `useEffect`, also browser-only.
 */

import { useCallback, useEffect, useMemo, useReducer, useState } from 'react';
import type { ReactNode } from 'react';
import {
  UnoConnect,
  UnoConnectError,
  type ConnectedIdentity,
  type SignedNostrEvent,
  type UnoConnectOptions,
  type UnsignedNostrEvent,
} from '@nostr-uno/connect';

import { UnoConnectContext, type UnoConnectContextValue } from './context.js';

/**
 * Props for `<UnoConnectProvider>`. Mirrors `UnoConnectOptions` 1:1 plus
 * `children` and an optional `client` escape hatch for tests / advanced
 * users that want to inject a pre-built instance.
 */
export interface UnoConnectProviderProps extends UnoConnectOptions {
  children: ReactNode;
  /**
   * Optional pre-built `UnoConnect` instance. When supplied, all
   * `UnoConnectOptions` props on the provider are ignored. Primarily for
   * testing — the standard path is to let the provider construct one.
   */
  client?: UnoConnect;
  /**
   * Skip the automatic `restoreSession()` call on mount. Defaults to
   * `false` (i.e. the provider DOES attempt to restore). Set to `true`
   * if your app needs to gate restoration behind user input.
   */
  disableAutoRestore?: boolean;
}

type State = {
  identity: ConnectedIdentity | null;
  pending: boolean;
  error: UnoConnectError | Error | null;
};

type Action =
  | { type: 'identity'; identity: ConnectedIdentity | null }
  | { type: 'pending'; pending: boolean }
  | { type: 'error'; error: UnoConnectError | Error | null }
  | { type: 'reset' };

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'identity':
      return { ...state, identity: action.identity, error: null };
    case 'pending':
      return { ...state, pending: action.pending };
    case 'error':
      return { ...state, error: action.error, pending: false };
    case 'reset':
      return { identity: null, pending: false, error: null };
  }
}

const INITIAL_STATE: State = { identity: null, pending: false, error: null };

/**
 * Wrap your app (or a subtree) in `<UnoConnectProvider>` to make a single
 * `UnoConnect` instance available to descendants via `useUnoConnect()`.
 *
 * @example
 * ```tsx
 * <UnoConnectProvider appName="My App" permissions={['sign_event:1']}>
 *   <YourApp />
 * </UnoConnectProvider>
 * ```
 */
export function UnoConnectProvider(props: UnoConnectProviderProps): ReactNode {
  const {
    children,
    client: injectedClient,
    disableAutoRestore = false,
    ...options
  } = props;

  const [state, dispatch] = useReducer(reducer, INITIAL_STATE);

  // Construct the client lazily inside useState's initializer so it only
  // ever runs once per mount, and never during SSR.
  const [client] = useState<UnoConnect>(() => {
    if (injectedClient) return injectedClient;
    // Extract UnoConnectOptions explicitly — the spread above already
    // dropped React-only props, but TypeScript still wants us to be
    // explicit about what we're forwarding.
    return new UnoConnect(options as UnoConnectOptions);
  });

  // Subscribe to identity changes via the core API. Works for both
  // injected and provider-constructed clients.
  useEffect(() => {
    const off = client.addIdentityListener((identity) => {
      dispatch({ type: 'identity', identity });
    });
    return off;
  }, [client]);

  // Auto-restore session on mount.
  useEffect(() => {
    if (disableAutoRestore) return;
    let cancelled = false;
    void (async () => {
      try {
        const restored = await client.restoreSession();
        if (cancelled) return;
        if (restored) dispatch({ type: 'identity', identity: restored });
      } catch (err) {
        if (cancelled) return;
        dispatch({
          type: 'error',
          error: err instanceof Error ? err : new Error(String(err)),
        });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [client, disableAutoRestore]);

  const connect = useCallback(async (): Promise<ConnectedIdentity> => {
    dispatch({ type: 'pending', pending: true });
    dispatch({ type: 'error', error: null });
    try {
      // Dynamic import keeps the modal (~10 KB of QR + web component code)
      // out of the main React adapter bundle. Apps that never call
      // connect() pay zero KB for the modal.
      const { openConnectModal } = await import('@nostr-uno/connect/modal');
      const identity = await openConnectModal(client);
      // The identity listener will dispatch 'identity' for us; we only
      // need to flip pending off here.
      dispatch({ type: 'pending', pending: false });
      return identity;
    } catch (err) {
      const wrapped =
        err instanceof UnoConnectError || err instanceof Error
          ? err
          : new Error(String(err));
      dispatch({ type: 'error', error: wrapped });
      throw wrapped;
    }
  }, [client]);

  const disconnect = useCallback(async (): Promise<void> => {
    dispatch({ type: 'pending', pending: true });
    try {
      await client.disconnect();
      dispatch({ type: 'reset' });
    } catch (err) {
      const wrapped =
        err instanceof UnoConnectError || err instanceof Error
          ? err
          : new Error(String(err));
      dispatch({ type: 'error', error: wrapped });
      throw wrapped;
    }
  }, [client]);

  const signEvent = useCallback(
    async (template: UnsignedNostrEvent): Promise<SignedNostrEvent> => {
      try {
        return await client.signEvent(template);
      } catch (err) {
        const wrapped =
          err instanceof UnoConnectError || err instanceof Error
            ? err
            : new Error(String(err));
        dispatch({ type: 'error', error: wrapped });
        throw wrapped;
      }
    },
    [client],
  );

  // Tear down the underlying signer on unmount so we don't leak relay
  // subscriptions when the provider is removed (e.g. on route change in
  // an SPA that mounts the provider conditionally).
  useEffect(() => {
    return () => {
      void client.disconnect().catch(() => {
        /* ignore — provider unmount is a best-effort cleanup */
      });
    };
  }, [client]);

  const value = useMemo<UnoConnectContextValue>(
    () => ({
      client,
      identity: state.identity,
      pending: state.pending,
      error: state.error,
      isConnected: state.identity !== null,
      connect,
      disconnect,
      signEvent,
    }),
    [client, state.identity, state.pending, state.error, connect, disconnect, signEvent],
  );

  return <UnoConnectContext.Provider value={value}>{children}</UnoConnectContext.Provider>;
}
