'use client';

/**
 * `useUnoConnect()` — the React hook for consuming the UnoConnect context.
 *
 * Throws a descriptive error if used outside a `<UnoConnectProvider>`, so
 * misconfiguration shows up at first render, not the first failed call.
 */

import { useContext } from 'react';

import { UnoConnectContext, type UnoConnectContextValue } from './context.js';

/**
 * Consume the active `UnoConnect` from the nearest `<UnoConnectProvider>`.
 *
 * @example
 * ```tsx
 * function SignInButton() {
 *   const { identity, connect, disconnect, isConnected, pending, error } = useUnoConnect();
 *   if (isConnected) return <button onClick={disconnect}>Disconnect {identity?.npub}</button>;
 *   return (
 *     <button onClick={connect} disabled={pending}>
 *       {pending ? 'Connecting…' : 'Sign in with Uno'}
 *       {error ? <span> ({error.message})</span> : null}
 *     </button>
 *   );
 * }
 * ```
 *
 * @throws Error if called outside a `<UnoConnectProvider>` subtree.
 */
export function useUnoConnect(): UnoConnectContextValue {
  const ctx = useContext(UnoConnectContext);
  if (!ctx) {
    throw new Error(
      '[uno-connect] useUnoConnect() must be used inside a <UnoConnectProvider>. ' +
        'Wrap your app (or the relevant subtree) in <UnoConnectProvider appName="...">.',
    );
  }
  return ctx;
}
