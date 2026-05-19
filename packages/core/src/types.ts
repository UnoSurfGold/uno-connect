/**
 * Public types for @nostr-uno/connect.
 *
 * Wire protocol is NIP-46 end-to-end. Anything labelled "Uno extension" is
 * non-standard and clearly marked so apps know what is portable.
 */

import type { ConnectStorage } from './storage.js';

/** A Nostr event in its standard unsigned shape (template). */
export interface UnsignedNostrEvent {
  kind: number;
  content: string;
  tags: string[][];
  created_at?: number;
  pubkey?: string;
}

/** A Nostr event after the remote signer has produced a signature. */
export interface SignedNostrEvent {
  id: string;
  pubkey: string;
  kind: number;
  content: string;
  tags: string[][];
  created_at: number;
  sig: string;
}

/**
 * Permission entries the SDK requests from the user's signer.
 *
 * Two forms accepted:
 *  - Raw NIP-46 strings (`"sign_event:1"`, `"nip44_encrypt"`, etc.)
 *  - Uno-extension object form `{ method, kind?, label }` — `label` is a
 *    human-readable string the signer can render verbatim (Uno extension).
 */
export type NostrConnectPermission =
  | string
  | {
      /** NIP-46 method ID (e.g. `sign_event`, `nip44_encrypt`). */
      method: string;
      /** Optional kind for `sign_event`. */
      kind?: number;
      /** Human-readable label (Uno extension). */
      label: string;
    };

/**
 * The connected identity returned by `connect()`.
 *
 * `pubkey` and `npub` are standard NIP-46 + nostr-tools derived. Everything
 * else is an Uno extension — populated when the user's signer supports
 * Uno's identity-aware return profile (e.g. Uno itself). Apps SHOULD treat
 * these as optional and degrade gracefully.
 */
export interface ConnectedIdentity {
  /** Standard. The hex pubkey of the user's identity. */
  pubkey: string;
  /** Standard. `npub1...` encoding of `pubkey`. */
  npub: string;
  /** Uno extension. Display name of the active identity (e.g. "Social"). */
  name?: string;
  /** Uno extension. OKLCH color string for visual theming. */
  color?: string;
  /** Uno extension. Avatar URL. */
  avatar?: string;
}

/** Options accepted by the `UnoConnect` constructor. */
export interface UnoConnectOptions {
  /** Human-readable name of the host app (shown to the user during pairing). */
  appName: string;
  /** URL of the host app (optional, populates app metadata). */
  appUrl?: string;
  /** App icon URL (optional, populates app metadata). */
  appIcon?: string;
  /**
   * Permissions the host app is requesting. Plain strings follow NIP-46
   * permission syntax; objects use the Uno extension form with `label`.
   */
  permissions?: NostrConnectPermission[];
  /**
   * Relay(s) the SDK should use to talk to the user's signer.
   * Defaults to `['wss://relay.nostr.uno']`.
   */
  relays?: string[];
  /**
   * Storage adapter for session persistence. Defaults to `localStorage`
   * in browser, throws in SSR — bring your own adapter for Capacitor /
   * Node / SSR.
   */
  storage?: ConnectStorage;
  /**
   * Connect timeout in milliseconds. Default: 60_000.
   */
  connectTimeoutMs?: number;
  /**
   * Called whenever the connected identity changes (connect / disconnect /
   * switch). Pass `null` on disconnect.
   */
  onIdentityChange?: (identity: ConnectedIdentity | null) => void;
  /**
   * Uno extension. If `true`, the SDK will publish a NIP-89 handler
   * announcement on first connect so the app appears in Uno's launcher.
   * Default: `false`.
   */
  publishNIP89?: boolean;
}

/** Result of building a `nostrconnect://` URI for QR / paste. */
export interface ConnectURIBundle {
  /** The full `nostrconnect://` URI suitable for QR encoding. */
  uri: string;
  /** The ephemeral client pubkey used to identify this pairing. */
  clientPubkey: string;
  /** Relays involved in the handshake. */
  relays: string[];
  /** Secret echoed back by the signer to confirm authenticity. */
  secret: string;
}
