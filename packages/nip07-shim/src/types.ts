/**
 * Type-level shape of the NIP-07 `window.nostr` object plus the
 * shim install options.
 *
 * `Nip07Provider` matches the de-facto NIP-07 surface as implemented
 * by Alby, nos2x, and friends.
 */

import type { SignedNostrEvent, UnoConnectOptions, UnsignedNostrEvent } from '@nostr-uno/connect';

/** NIP-07 `window.nostr` shape. */
export interface Nip07Provider {
  getPublicKey(): Promise<string>;
  signEvent(event: UnsignedNostrEvent): Promise<SignedNostrEvent>;
  getRelays?(): Promise<Record<string, { read: boolean; write: boolean }>>;
  nip04?: {
    encrypt(pubkey: string, plaintext: string): Promise<string>;
    decrypt(pubkey: string, ciphertext: string): Promise<string>;
  };
  nip44?: {
    encrypt(pubkey: string, plaintext: string): Promise<string>;
    decrypt(pubkey: string, ciphertext: string): Promise<string>;
  };
}

/** Options for {@link installUnoNostrShim}. */
export interface InstallShimOptions extends UnoConnectOptions {
  /**
   * If `true`, overwrite `window.nostr` even when something already lives
   * there (e.g. a browser extension). Default: `false`.
   */
  force?: boolean;
  /**
   * If `true`, only install when no `window.nostr` exists. Useful for
   * "shim if absent" deployments — extension users keep their extension,
   * everyone else gets Uno. Default: `false`.
   */
  asFallback?: boolean;
  /**
   * Provide a pre-built `UnoConnect` instance instead of constructing one.
   * If set, the rest of the {@link UnoConnectOptions} are ignored.
   */
  client?: import('@nostr-uno/connect').UnoConnect;
  /**
   * Custom global to install on. Defaults to `globalThis` (browser:
   * `window`). Useful for tests.
   */
  target?: { nostr?: Nip07Provider };
}

/** Result returned by {@link installUnoNostrShim}. */
export interface InstallShimResult {
  /** `true` if the shim was actually installed. */
  installed: boolean;
  /**
   * Why install was skipped (when `installed === false`). One of:
   *  - `existing_provider`  — `window.nostr` was already present, and
   *    neither `force` nor `asFallback`-with-absent applied.
   *  - `already_shimmed`    — this exact shim is already mounted.
   *  - `no_global`          — no global target available (SSR).
   */
  reason?: 'existing_provider' | 'already_shimmed' | 'no_global';
  /** The provider object that was installed (or that was already there). */
  provider?: Nip07Provider;
  /** Restore previous `window.nostr` (whatever it was, including `undefined`). */
  uninstall: () => void;
  /** The underlying client (so callers can `addIdentityListener`, etc.). */
  client?: import('@nostr-uno/connect').UnoConnect;
}
