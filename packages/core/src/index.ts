/**
 * @nostr-uno/connect — Drop-in NIP-46 client SDK with identity-aware UX.
 *
 * @example
 * ```ts
 * import { UnoConnect } from '@nostr-uno/connect';
 *
 * const uno = new UnoConnect({
 *   appName: 'My App',
 *   permissions: ['sign_event:1', 'sign_event:7'],
 * });
 *
 * const identity = await uno.connect();
 * const signed = await uno.signEvent({ kind: 1, content: 'gm', tags: [] });
 * ```
 */

export { UnoConnect } from './client.js';
export { UnoConnectError, type UnoConnectErrorCode } from './errors.js';
export type {
  ConnectedIdentity,
  ConnectURIBundle,
  NostrConnectPermission,
  SignedNostrEvent,
  UnoConnectOptions,
  UnsignedNostrEvent,
} from './types.js';
export {
  type ConnectStorage,
  memoryStorage,
  localStorageAdapter,
} from './storage.js';
export {
  normalizePermission,
  normalizePermissions,
  permissionLabel,
  permissionsWithLabels,
} from './permissions.js';
export {
  parseBunkerURI,
  parseNostrConnectURI,
  validateBunkerURI,
  validateNostrConnectURI,
  type ParsedBunkerURI,
  type ParsedNostrConnectURI,
} from './uri.js';
