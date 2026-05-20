'use client';

/**
 * Like `useUnoConnect()` but returns `null` instead of throwing when used
 * outside a provider. Internal helper for components that support both
 * "inside provider" and "standalone" modes (e.g. `<UnoConnectButton>`).
 */

import { useContext } from 'react';

import { UnoConnectContext, type UnoConnectContextValue } from '../context.js';

export function useUnoConnectOptional(): UnoConnectContextValue | null {
  return useContext(UnoConnectContext);
}
