/**
 * URI parsing + validation helpers.
 *
 * We accept both `nostrconnect://` and `bunker://` flows, mirroring NIP-46.
 *
 * For nostrconnect://, the path component is the *client* pubkey (the SDK
 * is the client). For bunker://, the path is the *remote signer* pubkey.
 */

import { UnoConnectError } from './errors.js';

export interface ParsedNostrConnectURI {
  clientPubkey: string;
  relays: string[];
  secret?: string;
  permissions?: string[];
  metadata?: {
    name?: string;
    url?: string;
    image?: string;
  };
}

export interface ParsedBunkerURI {
  remote: string;
  relays: string[];
  secret?: string;
}

const HEX64 = /^[a-f0-9]{64}$/i;

/** Parse a `nostrconnect://` URI. Throws `UnoConnectError` on failure. */
export function parseNostrConnectURI(uri: string): ParsedNostrConnectURI {
  if (typeof uri !== 'string' || !uri.startsWith('nostrconnect://')) {
    throw new UnoConnectError('invalid_uri', 'URI must start with nostrconnect://');
  }

  let url: URL;
  try {
    url = new URL(uri.replace('nostrconnect://', 'https://placeholder/'));
  } catch (err) {
    throw new UnoConnectError('invalid_uri', 'Malformed nostrconnect:// URI', err);
  }

  const clientPubkey = url.pathname.replace(/^\//, '');
  if (!HEX64.test(clientPubkey)) {
    throw new UnoConnectError('invalid_uri', 'Invalid client pubkey in URI');
  }

  const relays = url.searchParams.getAll('relay');
  if (relays.length === 0) {
    throw new UnoConnectError('invalid_uri', 'Missing relay parameter');
  }
  for (const relay of relays) {
    if (!relay.startsWith('wss://') && !relay.startsWith('ws://')) {
      throw new UnoConnectError('invalid_uri', `Invalid relay URL: ${relay}`);
    }
  }

  const secret = url.searchParams.get('secret') ?? undefined;
  const permsRaw = url.searchParams.get('perms');
  const permissions = permsRaw
    ? permsRaw.split(',').map((s) => s.trim()).filter(Boolean)
    : undefined;

  const name = url.searchParams.get('name') ?? undefined;
  const appUrl = url.searchParams.get('url') ?? undefined;
  const image = url.searchParams.get('image') ?? undefined;
  const metadata =
    name || appUrl || image
      ? { name: name ?? undefined, url: appUrl ?? undefined, image: image ?? undefined }
      : undefined;

  return { clientPubkey, relays, secret, permissions, metadata };
}

/** Parse a `bunker://` URI. Throws `UnoConnectError` on failure. */
export function parseBunkerURI(uri: string): ParsedBunkerURI {
  if (typeof uri !== 'string' || !uri.startsWith('bunker://')) {
    throw new UnoConnectError('invalid_uri', 'URI must start with bunker://');
  }

  let url: URL;
  try {
    url = new URL(uri.replace('bunker://', 'https://placeholder/'));
  } catch (err) {
    throw new UnoConnectError('invalid_uri', 'Malformed bunker:// URI', err);
  }

  const remote = url.pathname.replace(/^\//, '');
  if (!HEX64.test(remote)) {
    throw new UnoConnectError('invalid_uri', 'Invalid remote pubkey in bunker URI');
  }

  const relays = url.searchParams.getAll('relay');
  if (relays.length === 0) {
    throw new UnoConnectError('invalid_uri', 'Missing relay parameter');
  }

  return {
    remote,
    relays,
    secret: url.searchParams.get('secret') ?? undefined,
  };
}

/** Validate without throwing — returns an error message or `null`. */
export function validateNostrConnectURI(uri: string): string | null {
  try {
    parseNostrConnectURI(uri);
    return null;
  } catch (err) {
    return err instanceof Error ? err.message : 'Invalid URI';
  }
}

export function validateBunkerURI(uri: string): string | null {
  try {
    parseBunkerURI(uri);
    return null;
  } catch (err) {
    return err instanceof Error ? err.message : 'Invalid URI';
  }
}
