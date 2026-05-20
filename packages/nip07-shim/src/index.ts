/**
 * @nostr-uno/connect-nip07-shim — drop-in `window.nostr` (NIP-07) shim
 * backed by Uno NIP-46.
 *
 * @example
 * ```ts
 * import { installUnoNostrShim } from '@nostr-uno/connect-nip07-shim';
 *
 * installUnoNostrShim({ appName: 'My Legacy App' });
 * // Existing code that uses window.nostr.signEvent(...) now routes to Uno.
 * ```
 *
 * Coexistence: by default the shim refuses to overwrite a pre-existing
 * `window.nostr` (so users with a browser extension keep their extension).
 * Pass `{ force: true }` to override or `{ asFallback: true }` to install
 * only when no extension is present.
 */

export { installUnoNostrShim } from './install.js';
export { buildNip07Provider, isShim } from './provider.js';

export type {
  InstallShimOptions,
  InstallShimResult,
  Nip07Provider,
} from './types.js';
