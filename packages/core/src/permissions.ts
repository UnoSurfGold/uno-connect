/**
 * Permission helpers.
 *
 * NIP-46 permission strings look like `method` or `method:argument`
 * (e.g. `sign_event:1`, `nip44_encrypt`, `get_public_key`).
 *
 * Uno extension: callers may pass an object form with a human-readable
 * `label`. We serialise to the NIP-46 wire form on the way out, and expose
 * the labels separately to UIs that want to render them.
 */

import type { NostrConnectPermission } from './types.js';
import { UnoConnectError } from './errors.js';

const KNOWN_METHODS = new Set([
  'connect',
  'create_account',
  'get_public_key',
  'sign_event',
  'ping',
  'nip04_encrypt',
  'nip04_decrypt',
  'nip44_encrypt',
  'nip44_decrypt',
  'switch_relays',
]);

/** Default human-readable labels (Uno extension) keyed by NIP-46 method. */
const DEFAULT_LABELS: Record<string, string> = {
  get_public_key: 'Read your public key',
  sign_event: 'Sign Nostr events as you',
  ping: 'Check signer health',
  nip04_encrypt: 'Encrypt legacy DMs as you',
  nip04_decrypt: 'Decrypt your legacy DMs',
  nip44_encrypt: 'Encrypt messages as you',
  nip44_decrypt: 'Decrypt your messages',
  switch_relays: 'Switch the relays we communicate over',
};

const DEFAULT_KIND_LABELS: Record<number, string> = {
  0: 'Update your profile metadata',
  1: 'Post text notes as you',
  3: 'Update your follow list',
  4: 'Send legacy DMs as you',
  6: 'Repost notes as you',
  7: 'React to posts as you',
  9734: 'Send zap requests as you',
  9735: 'Receive zap receipts as you',
  10002: 'Update your relay list',
  30023: 'Publish long-form articles as you',
};

/** Parse a single permission token; returns the canonical NIP-46 wire form. */
export function normalizePermission(perm: NostrConnectPermission): string {
  if (typeof perm === 'string') {
    if (!perm.length) throw new UnoConnectError('invalid_permission', 'Empty permission string');
    return perm;
  }
  if (!perm.method) {
    throw new UnoConnectError('invalid_permission', 'Permission object missing `method`');
  }
  if (!KNOWN_METHODS.has(perm.method)) {
    // Don't reject — NIP-46 is extensible — but warn via a typed wire.
    // Apps may opt into custom methods their signer supports.
  }
  if (typeof perm.kind === 'number') {
    return `${perm.method}:${perm.kind}`;
  }
  return perm.method;
}

/** Normalize a list of permissions and dedupe. */
export function normalizePermissions(perms?: NostrConnectPermission[]): string[] {
  if (!perms || perms.length === 0) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const p of perms) {
    const wire = normalizePermission(p);
    if (!seen.has(wire)) {
      seen.add(wire);
      out.push(wire);
    }
  }
  return out;
}

/**
 * Resolve the human-readable label for a permission. Uno extension.
 *
 * Returns the caller-supplied `label` if present, otherwise falls back to
 * built-in defaults, otherwise echoes the wire form.
 */
export function permissionLabel(perm: NostrConnectPermission): string {
  if (typeof perm === 'object' && perm.label) return perm.label;

  const wire = normalizePermission(perm);
  const [method, arg] = wire.split(':');
  if (method === 'sign_event' && arg !== undefined && arg !== '') {
    const kind = Number(arg);
    if (!Number.isNaN(kind) && DEFAULT_KIND_LABELS[kind]) {
      return DEFAULT_KIND_LABELS[kind];
    }
    return `Sign kind:${kind} events as you`;
  }
  if (method && DEFAULT_LABELS[method]) return DEFAULT_LABELS[method];
  return wire;
}

/** Pair each permission with its display label (Uno extension). */
export function permissionsWithLabels(
  perms?: NostrConnectPermission[],
): Array<{ wire: string; label: string }> {
  if (!perms) return [];
  return perms.map((p) => ({
    wire: normalizePermission(p),
    label: permissionLabel(p),
  }));
}
