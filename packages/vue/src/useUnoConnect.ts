/**
 * `useUnoConnect()` — primary composable for Vue 3 apps.
 *
 * Two usage modes:
 *  - With options: creates a new `UnoConnect` client owned by this composable.
 *  - With no options + a `<UnoConnectProvider>` ancestor: reuses the
 *    provided client via Vue's inject() API.
 *
 * Either way, returns reactive refs that update on identity changes plus
 * stable action functions safe to bind in templates.
 */

import { computed, inject, onScopeDispose, ref, shallowRef } from 'vue';
import {
  UnoConnect,
  UnoConnectError,
  type ConnectedIdentity,
  type SignedNostrEvent,
  type UnoConnectOptions,
  type UnsignedNostrEvent,
} from '@nostr-uno/connect';
import { unoConnectKey } from './key.js';
import type { UseUnoConnectReturn } from './types.js';

/**
 * If `options` is omitted, an ancestor `<UnoConnectProvider>` must have
 * called `provide(unoConnectKey, client)`. Otherwise the call throws.
 *
 * @example
 * ```ts
 * const { identity, isConnected, connect, signEvent } = useUnoConnect({
 *   appName: 'My App',
 *   permissions: ['sign_event:1'],
 * });
 * ```
 */
export function useUnoConnect(options?: UnoConnectOptions): UseUnoConnectReturn {
  const provided = inject(unoConnectKey, null);

  let client: UnoConnect;
  let ownsClient = false;
  if (options) {
    client = new UnoConnect(options);
    ownsClient = true;
  } else if (provided) {
    client = provided;
  } else {
    throw new UnoConnectError(
      'invalid_permission',
      'useUnoConnect() requires either UnoConnectOptions or a parent <UnoConnectProvider>',
    );
  }

  return bindClient(client, ownsClient, options?.onIdentityChange);
}

/**
 * Internal: turn an already-constructed `UnoConnect` into a reactive
 * composable. Exported for the `<UnoConnectButton client={...}>` path.
 */
export function bindClient(
  client: UnoConnect,
  ownsClient: boolean,
  userOnIdentityChange?: (id: ConnectedIdentity | null) => void,
): UseUnoConnectReturn {
  const identity = shallowRef<ConnectedIdentity | null>(client.getConnectedIdentity());
  const isPending = ref(false);
  const error = shallowRef<UnoConnectError | null>(null);
  const isConnected = computed(() => identity.value !== null);

  // Bridge identity changes to the reactive ref via the listener API.
  // `userOnIdentityChange` (if any) is invoked by the core's notify path
  // since it was passed in the constructor options; we just listen.
  // We also support the deprecated path where adapters might have been
  // constructed without options but want a callback wired here.
  const offIdentityListener = client.addIdentityListener((next) => {
    identity.value = next;
  });
  if (userOnIdentityChange && !((client as unknown as { options: UnoConnectOptions }).options.onIdentityChange)) {
    // useUnoConnect(options) path: forward to the user too.
    client.addIdentityListener(userOnIdentityChange);
  }

  const wrap = async <T>(fn: () => Promise<T>): Promise<T> => {
    isPending.value = true;
    error.value = null;
    try {
      return await fn();
    } catch (err) {
      const wrapped =
        err instanceof UnoConnectError
          ? err
          : new UnoConnectError('unknown', err instanceof Error ? err.message : String(err), err);
      error.value = wrapped;
      throw wrapped;
    } finally {
      isPending.value = false;
    }
  };

  const connect = (
    opts: { bunkerURI?: string; signal?: AbortSignal } = {},
  ): Promise<ConnectedIdentity> => wrap(() => client.connect(opts));

  const signEvent = (template: UnsignedNostrEvent): Promise<SignedNostrEvent> =>
    wrap(() => client.signEvent(template));

  const disconnect = (): Promise<void> => wrap(() => client.disconnect());

  const restoreSession = (): Promise<ConnectedIdentity | null> =>
    wrap(() => client.restoreSession());

  // Unwire our listener when the scope ends. If we own the client we also
  // tear it down (the consumer cannot reuse a client we constructed).
  onScopeDispose(() => {
    offIdentityListener();
    if (ownsClient) {
      void client.disconnect().catch(() => {
        /* best effort */
      });
    }
  });

  return {
    identity,
    isConnected,
    isPending,
    error,
    connect,
    signEvent,
    disconnect,
    restoreSession,
    client,
  };
}
