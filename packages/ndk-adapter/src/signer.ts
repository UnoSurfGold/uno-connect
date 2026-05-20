/**
 * `UnoNDKSigner` — bridges `@nostr-uno/connect` (NIP-46 over the Uno
 * SDK) into anything that expects an `NDKSigner`.
 *
 * The class is intentionally thin. Connection state, retries, transport,
 * and storage all live in `UnoConnect`; this file only translates between
 * the two type surfaces:
 *
 * ```
 *  ┌──────────────┐    sign / encrypt / decrypt / user      ┌────────────┐
 *  │   NDK app    │ ────────────────────────────────────►   │ UnoConnect │
 *  └──────────────┘ ◄──────── NIP-46 transport ────────     └────────────┘
 *           ▲          (relays handled by UnoConnect)              │
 *           │                                                      │
 *           └──── identity-change events bubble back ──────────────┘
 * ```
 *
 * The signer satisfies the NDK signer interface for both NDK 2.18+ and
 * NDK 3.x — the interface is identical between those majors.
 */

import type NDK from '@nostr-dev-kit/ndk';
import {
  NDKUser,
  type NDKEncryptionScheme,
  type NDKRelay,
  type NDKSigner,
  type NostrEvent,
} from '@nostr-dev-kit/ndk';
import {
  UnoConnect,
  UnoConnectError,
  type ConnectedIdentity,
  type SignedNostrEvent,
  type UnoConnectOptions,
  type UnsignedNostrEvent,
} from '@nostr-uno/connect';

/**
 * Options for `UnoNDKSigner`. Accepts the full `UnoConnectOptions`
 * surface so any setting available on `new UnoConnect(...)` is also
 * available here, plus a single Uno-specific extension:
 *
 *  - `client` — pre-built `UnoConnect` instance. When supplied, the
 *    signer skips constructing its own and the rest of the options
 *    (`appName`, `permissions`, etc.) are ignored. Use this to share
 *    the same client between a UI adapter (React / Svelte / Vue) and
 *    NDK so identity-change listeners stay in sync.
 */
export type UnoNDKSignerOptions =
  | UnoConnectOptions
  | { client: UnoConnect };

/**
 * NDK signer backed by `@nostr-uno/connect`.
 *
 * @example Standalone — UnoConnect built internally
 * ```ts
 * import NDK from '@nostr-dev-kit/ndk';
 * import { UnoNDKSigner } from '@nostr-uno/connect-ndk';
 *
 * const ndk = new NDK({ explicitRelayUrls: ['wss://relay.damus.io'] });
 * ndk.signer = new UnoNDKSigner({ appName: 'My App' });
 * await ndk.signer.blockUntilReady(); // user pairs with Uno via QR/paste
 * await ndk.connect();
 * ```
 *
 * @example Shared UnoConnect instance
 * ```ts
 * import { UnoConnect } from '@nostr-uno/connect';
 *
 * const uno = new UnoConnect({ appName: 'My App' });
 * // ...also passed to a React/Svelte/Vue provider for the UI...
 * ndk.signer = new UnoNDKSigner({ client: uno });
 * ```
 */
export class UnoNDKSigner implements NDKSigner {
  private readonly uno: UnoConnect;
  private readonly ndk: NDK | undefined;
  private _user: NDKUser | undefined;
  private _userPromise: Promise<NDKUser> | undefined;
  private _identityUnsub: (() => void) | null = null;

  /**
   * @param options Either a `UnoConnectOptions` bag (signer constructs
   *   its own client) or `{ client }` to reuse a shared `UnoConnect`.
   * @param ndk Optional NDK instance — when provided, NDKUser objects
   *   the signer returns are created via `ndk.getUser({ pubkey })` so
   *   they benefit from NDK's user cache.
   */
  constructor(options: UnoNDKSignerOptions, ndk?: NDK) {
    this.uno = 'client' in options ? options.client : new UnoConnect(options);
    this.ndk = ndk;

    // Restore _user immediately if the wrapped client is already paired
    // (e.g. after `client.restoreSession()` finished before we wrapped it).
    const existing = this.uno.getConnectedIdentity();
    if (existing) {
      this._user = this.toUser(existing.pubkey);
    }

    // Keep _user in sync with identity changes from the underlying client.
    // Consumers still need to rebuild NDK on a true identity switch (the
    // pubkey changed, so NDK's relay-auth and outbox caches are stale) —
    // see the README. But for cases where downstream code holds a
    // long-lived signer reference and only calls `user()` / `pubkey`
    // occasionally, keeping these fields fresh prevents the signer from
    // returning a stale identity.
    this._identityUnsub = this.uno.addIdentityListener((identity) => {
      if (identity) {
        this._user = this.toUser(identity.pubkey);
      } else {
        this._user = undefined;
      }
      // Drop the cached promise so the next `user()` call re-resolves
      // against the new state instead of returning the previous user.
      this._userPromise = undefined;
    });
  }

  // ---------- NDKSigner: synchronous accessors ----------

  /**
   * Synchronous pubkey accessor. Mirrors `NDKNip07Signer.pubkey` — throws
   * `"Not ready"` when the signer hasn't completed pairing yet. NDK uses
   * this from `event.author` / `event.sign()` codepaths that can't await.
   *
   * Reads from the locally cached `_user` (kept in sync by the identity
   * listener) rather than `uno.getPublicKey()` so tests and call sites
   * see a consistent answer even when the wrapped client is stubbed.
   */
  get pubkey(): string {
    if (!this._user) throw new Error('Not ready');
    return this._user.pubkey;
  }

  /** Synchronous user accessor. Throws if not yet ready. */
  get userSync(): NDKUser {
    if (!this._user) throw new Error('User not ready');
    return this._user;
  }

  // ---------- NDKSigner: connect / user resolution ----------

  /**
   * Block until paired with the user's signer. Returns the connected
   * NDKUser. Safe to call multiple times — subsequent calls return the
   * cached user immediately. Concurrent callers share the same in-flight
   * pairing promise.
   */
  async blockUntilReady(): Promise<NDKUser> {
    if (this._user) return this._user;
    if (!this._userPromise) {
      this._userPromise = (async () => {
        const identity = await this.uno.connect();
        // The identity listener may have already populated _user
        // synchronously inside connect(); reuse it so concurrent
        // callers all get the same NDKUser instance.
        if (!this._user) {
          this._user = this.toUser(identity.pubkey);
        }
        return this._user;
      })();
    }
    return this._userPromise;
  }

  /**
   * Returns a promise for the connected NDKUser. Memoized — concurrent
   * callers share the same in-flight pairing promise.
   */
  async user(): Promise<NDKUser> {
    if (this._user) return this._user;
    return this.blockUntilReady();
  }

  // ---------- NDKSigner: signing ----------

  /**
   * Sign an NDK event template. Returns the hex signature; NDK assigns
   * `event.sig` and `event.id` from this.
   *
   * @throws `UnoConnectError('not_connected')` if `blockUntilReady()`
   *   hasn't been called.
   * @throws `UnoConnectError('sign_rejected')` if the user rejects.
   */
  async sign(event: NostrEvent): Promise<string> {
    const template: UnsignedNostrEvent = {
      kind: event.kind ?? 1,
      content: event.content ?? '',
      tags: event.tags ?? [],
      created_at: event.created_at,
      pubkey: event.pubkey,
    };
    const signed: SignedNostrEvent = await this.uno.signEvent(template);
    return signed.sig;
  }

  // ---------- NDKSigner: encryption ----------

  /**
   * Declares what encryption schemes Uno supports. NIP-04 + NIP-44.
   * NDK uses this to feature-gate `event.encrypt` / `event.decrypt`.
   */
  async encryptionEnabled(
    scheme?: NDKEncryptionScheme,
  ): Promise<NDKEncryptionScheme[]> {
    const all: NDKEncryptionScheme[] = ['nip04', 'nip44'];
    if (!scheme) return all;
    return all.includes(scheme) ? [scheme] : [];
  }

  /**
   * Encrypt for `recipient`. Defaults to NIP-44 (the modern scheme NDK
   * itself defaults to). Pass `'nip04'` for legacy DMs.
   */
  async encrypt(
    recipient: NDKUser,
    value: string,
    scheme?: NDKEncryptionScheme,
  ): Promise<string> {
    if (scheme === 'nip04') {
      return this.uno.nip04Encrypt(recipient.pubkey, value);
    }
    if (scheme && scheme !== 'nip44') {
      throw new UnoConnectError(
        'invalid_permission',
        `Encryption scheme '${scheme}' is not supported by UnoNDKSigner`,
      );
    }
    return this.uno.nip44Encrypt(recipient.pubkey, value);
  }

  /**
   * Decrypt from `sender`. Defaults to NIP-44; pass `'nip04'` for legacy.
   */
  async decrypt(
    sender: NDKUser,
    value: string,
    scheme?: NDKEncryptionScheme,
  ): Promise<string> {
    if (scheme === 'nip04') {
      return this.uno.nip04Decrypt(sender.pubkey, value);
    }
    if (scheme && scheme !== 'nip44') {
      throw new UnoConnectError(
        'invalid_permission',
        `Decryption scheme '${scheme}' is not supported by UnoNDKSigner`,
      );
    }
    return this.uno.nip44Decrypt(sender.pubkey, value);
  }

  // ---------- NDKSigner: relays + serialization ----------

  /**
   * Report the relays the underlying NIP-46 session uses to reach the
   * signer. NDK consumes this for outbox-model hints and relay-policy
   * defaults. We mark every relay as both readable and writable.
   *
   * Returns `NDKRelay` instances when an `ndk` argument is supplied; an
   * empty array otherwise (NDK only calls this method during outbox
   * resolution, where it always passes `ndk`).
   */
  async relays(ndk?: NDK): Promise<NDKRelay[]> {
    if (!ndk) return [];
    const map = this.uno.getRelays();
    const out: NDKRelay[] = [];
    for (const url of Object.keys(map)) {
      // `ndk.pool.getRelay(url, false, true)` returns the pool's existing
      // NDKRelay if one exists, or constructs and registers a new one.
      // This avoids leaking ad-hoc NDKRelay instances NDK's pool would
      // not deduplicate.
      const relay = ndk.pool.getRelay(url, false, true);
      if (relay) out.push(relay);
    }
    return out;
  }

  /**
   * Serialization payload. We deliberately return a non-restorable token
   * because pairing state lives inside `UnoConnect`'s storage adapter,
   * not the signer — restoring an `UnoNDKSigner` from JSON would
   * silently lose the bunker secret, ephemeral client key, and listener
   * subscriptions. Apps should persist `UnoConnect` via its own
   * `restoreSession()` mechanism and re-wrap with a fresh signer at
   * boot. `toPayload()` exists only because the NDK interface requires
   * it; calling `fromPayload` on the result would not produce a working
   * signer (and we don't expose one).
   */
  toPayload(): string {
    return JSON.stringify({ type: 'uno', payload: '' });
  }

  // ---------- Uno extensions ----------

  /** Escape hatch — the underlying `UnoConnect` instance. */
  get unoClient(): UnoConnect {
    return this.uno;
  }

  /**
   * Tear down this signer. Disconnects the underlying `UnoConnect`
   * (unless it was provided externally via `{ client }` — in that case
   * we only detach our identity listener, leaving the shared client
   * alive for other consumers).
   */
  async dispose(opts: { disconnect?: boolean } = {}): Promise<void> {
    this._identityUnsub?.();
    this._identityUnsub = null;
    this._user = undefined;
    this._userPromise = undefined;
    if (opts.disconnect) {
      await this.uno.disconnect();
    }
  }

  /**
   * Forward to `UnoConnect.disconnect()`. Convenience for apps that want
   * to wire a "Sign out" button straight to the signer.
   */
  async disconnect(): Promise<void> {
    await this.uno.disconnect();
  }

  /**
   * Subscribe to identity changes on the underlying client. Returns an
   * unsubscribe function. Useful when an app wants to rebuild NDK after
   * the user switches identities in Uno.
   */
  onIdentityChange(
    fn: (identity: ConnectedIdentity | null) => void,
  ): () => void {
    return this.uno.addIdentityListener(fn);
  }

  // ---------- internals ----------

  private toUser(pubkey: string): NDKUser {
    if (this.ndk) return this.ndk.getUser({ pubkey });
    return new NDKUser({ pubkey });
  }
}
