/**
 * `installUnoNostrShim()` — mount the NIP-07 provider on `window.nostr`.
 *
 * Coexistence rules (in priority order):
 *  1. `force: true` — always overwrites.
 *  2. `asFallback: true` — installs only when no `window.nostr` exists.
 *  3. default — installs unless a foreign provider is already present.
 *     If a shim from THIS package is already present, returns a successful
 *     no-op so re-imports are safe.
 */

import { UnoConnect } from '@nostr-uno/connect';
import { buildNip07Provider, isShim } from './provider.js';
import type {
  InstallShimOptions,
  InstallShimResult,
  Nip07Provider,
} from './types.js';

const NOOP = (): void => {
  /* no-op uninstall used by skip paths */
};

/**
 * Install Uno's NIP-46-backed NIP-07 provider on the global `nostr` slot.
 *
 * @example
 * ```ts
 * import { installUnoNostrShim } from '@nostr-uno/connect-nip07-shim';
 *
 * installUnoNostrShim({ appName: 'Legacy App' });
 * // window.nostr now routes to Uno via NIP-46.
 * ```
 */
export function installUnoNostrShim(options: InstallShimOptions): InstallShimResult {
  // `target === null` is the explicit "no global, please" signal — only
  // `undefined` falls back to `globalThis`. This lets callers opt out
  // cleanly in SSR / sandboxed environments.
  const target =
    'target' in options
      ? options.target ?? null
      : typeof globalThis !== 'undefined'
        ? (globalThis as { nostr?: Nip07Provider })
        : null;

  if (!target) {
    return { installed: false, reason: 'no_global', uninstall: NOOP };
  }

  const existing = target.nostr;
  if (existing) {
    if (isShim(existing) && !options.force) {
      // Our own shim is already mounted — idempotent success.
      return {
        installed: false,
        reason: 'already_shimmed',
        provider: existing,
        uninstall: NOOP,
      };
    }
    if (options.asFallback) {
      // Caller asked us not to clobber any existing provider.
      return {
        installed: false,
        reason: 'existing_provider',
        provider: existing,
        uninstall: NOOP,
      };
    }
    if (!options.force) {
      // Default: don't clobber a foreign provider.
      return {
        installed: false,
        reason: 'existing_provider',
        provider: existing,
        uninstall: NOOP,
      };
    }
  }

  const client = options.client ?? new UnoConnect(options);
  const provider = buildNip07Provider(client);
  const previous = target.nostr;
  target.nostr = provider;

  return {
    installed: true,
    provider,
    client,
    uninstall: () => {
      if (target.nostr === provider) {
        if (previous === undefined) {
          delete target.nostr;
        } else {
          target.nostr = previous;
        }
      }
    },
  };
}
