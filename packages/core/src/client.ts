/**
 * UnoConnect — NIP-46 client wrapper.
 *
 * Thin facade over `applesauce-signers` `NostrConnectSigner` with:
 *   - Pluggable transport (default: nostr-tools SimplePool)
 *   - Pluggable storage (default: localStorage)
 *   - Identity-aware return (Uno extension; standard NIP-46 fields fall back gracefully)
 *   - Typed error catalogue
 *   - Permission normalization with optional human-readable labels (Uno extension)
 */

import { nip19 } from 'nostr-tools';
import { generateSecretKey } from 'nostr-tools/pure';
import { bytesToHex, hexToBytes } from '@noble/hashes/utils';
import { NostrConnectSigner } from 'applesauce-signers/signers';
import { PrivateKeySigner } from 'applesauce-signers/signers';

import type {
  ConnectedIdentity,
  ConnectURIBundle,
  SignedNostrEvent,
  UnoConnectOptions,
  UnsignedNostrEvent,
} from './types.js';
import { UnoConnectError } from './errors.js';
import { normalizePermissions } from './permissions.js';
import {
  type ConnectStorage,
  clearSession,
  loadSession,
  localStorageAdapter,
  saveSession,
} from './storage.js';
import { parseBunkerURI } from './uri.js';
import { defaultPublishMethod, defaultSubscriptionMethod } from './transport.js';

const DEFAULT_RELAYS = ['wss://relay.nostr.uno'];
const DEFAULT_CONNECT_TIMEOUT_MS = 60_000;

/**
 * The main developer-facing entry point.
 *
 * ```ts
 * const uno = new UnoConnect({ appName: 'My App', permissions: ['sign_event:1'] });
 * await uno.connect();
 * const signed = await uno.signEvent({ kind: 1, content: 'gm', tags: [] });
 * ```
 */
export class UnoConnect {
  private readonly options: Required<
    Pick<UnoConnectOptions, 'appName' | 'relays' | 'connectTimeoutMs'>
  > &
    UnoConnectOptions;
  private readonly storage: ConnectStorage;
  private signer: NostrConnectSigner | null = null;
  private clientPrivateKeyHex: string | null = null;
  private currentIdentity: ConnectedIdentity | null = null;
  private identityListeners: Set<(id: ConnectedIdentity | null) => void> = new Set();

  constructor(options: UnoConnectOptions) {
    if (!options.appName || typeof options.appName !== 'string') {
      throw new UnoConnectError('invalid_permission', 'appName is required');
    }
    this.options = {
      ...options,
      relays: options.relays?.length ? options.relays : DEFAULT_RELAYS,
      connectTimeoutMs: options.connectTimeoutMs ?? DEFAULT_CONNECT_TIMEOUT_MS,
    };
    this.storage = options.storage ?? localStorageAdapter;
  }

  /**
   * Subscribe to identity changes. Fires whenever the connected identity
   * changes (connect / disconnect / switch / restore). Returns an
   * unsubscribe function.
   *
   * Use this from framework adapters (React / Svelte / Vue) so multiple
   * subscribers can coexist without contending for the single
   * `onIdentityChange` constructor option.
   *
   * @example
   * ```ts
   * const off = uno.addIdentityListener((identity) => updateUI(identity));
   * // later
   * off();
   * ```
   */
  addIdentityListener(fn: (id: ConnectedIdentity | null) => void): () => void {
    this.identityListeners.add(fn);
    return () => {
      this.identityListeners.delete(fn);
    };
  }

  /** Internal: notify all subscribers + the legacy onIdentityChange option. */
  private notifyIdentityChange(identity: ConnectedIdentity | null): void {
    for (const fn of this.identityListeners) {
      try {
        fn(identity);
      } catch {
        /* never let one bad listener break the others */
      }
    }
    this.options.onIdentityChange?.(identity);
  }

  /** Is the SDK currently connected to a signer? */
  isConnected(): boolean {
    return this.signer?.isConnected === true && !!this.currentIdentity;
  }

  /** The connected user's pubkey (hex), or `null` if not connected. */
  getPublicKey(): string | null {
    return this.currentIdentity?.pubkey ?? null;
  }

  /** Standard + Uno-extension identity info, or `null` if not connected. */
  getConnectedIdentity(): ConnectedIdentity | null {
    return this.currentIdentity;
  }

  /**
   * Build a `nostrconnect://` URI for the host app to render as a QR or
   * paste into a signer like Uno / nsec.app. After calling this the SDK
   * will listen on the relays for the signer's response.
   *
   * Most callers should use `connect()` instead which combines this with
   * awaiting the signer.
   */
  buildConnectURI(): ConnectURIBundle {
    const signer = this.ensureSigner();
    const uri = signer.getNostrConnectURI({
      name: this.options.appName,
      url: this.options.appUrl,
      image: this.options.appIcon,
      permissions: normalizePermissions(this.options.permissions),
    });
    return {
      uri,
      clientPubkey: signer.clientPubkey,
      relays: this.options.relays,
      secret: signer.secret,
    };
  }

  /**
   * Begin pairing. Resolves with the connected identity once the user's
   * signer responds; rejects on timeout or user rejection.
   *
   * If `bunkerURI` is supplied, the SDK uses the bunker-URI flow (paste
   * from nsec.app / Amber) instead of generating a `nostrconnect://` URI.
   */
  async connect(
    opts: { bunkerURI?: string; signal?: AbortSignal } = {},
  ): Promise<ConnectedIdentity> {
    if (opts.bunkerURI) {
      return this.connectViaBunker(opts.bunkerURI, opts.signal);
    }
    return this.connectViaNostrConnect(opts.signal);
  }

  /**
   * Sign an event via the connected signer. Throws `not_connected` if
   * `connect()` hasn't been called or session is stale.
   */
  async signEvent(template: UnsignedNostrEvent): Promise<SignedNostrEvent> {
    const signer = this.signer;
    if (!signer || !this.currentIdentity) {
      throw new UnoConnectError('not_connected', 'Call connect() before signEvent()');
    }
    try {
      const signed = await signer.signEvent({
        kind: template.kind,
        content: template.content,
        tags: template.tags,
        created_at: template.created_at ?? Math.floor(Date.now() / 1000),
        pubkey: template.pubkey ?? this.currentIdentity.pubkey,
      });
      return signed as SignedNostrEvent;
    } catch (err) {
      throw new UnoConnectError(
        'sign_rejected',
        err instanceof Error ? err.message : 'Sign request failed',
        err,
      );
    }
  }

  /**
   * NIP-04 encrypt via the remote signer. Used by the NIP-07 shim and
   * any apps that want raw DM ciphertexts.
   */
  async nip04Encrypt(pubkey: string, plaintext: string): Promise<string> {
    const signer = this.ensureConnectedSigner();
    try {
      return await signer.nip04Encrypt(pubkey, plaintext);
    } catch (err) {
      throw new UnoConnectError(
        'sign_rejected',
        err instanceof Error ? err.message : 'nip04 encrypt rejected',
        err,
      );
    }
  }

  /** NIP-04 decrypt via the remote signer. */
  async nip04Decrypt(pubkey: string, ciphertext: string): Promise<string> {
    const signer = this.ensureConnectedSigner();
    try {
      return await signer.nip04Decrypt(pubkey, ciphertext);
    } catch (err) {
      throw new UnoConnectError(
        'sign_rejected',
        err instanceof Error ? err.message : 'nip04 decrypt rejected',
        err,
      );
    }
  }

  /** NIP-44 encrypt via the remote signer. */
  async nip44Encrypt(pubkey: string, plaintext: string): Promise<string> {
    const signer = this.ensureConnectedSigner();
    try {
      return await signer.nip44Encrypt(pubkey, plaintext);
    } catch (err) {
      throw new UnoConnectError(
        'sign_rejected',
        err instanceof Error ? err.message : 'nip44 encrypt rejected',
        err,
      );
    }
  }

  /** NIP-44 decrypt via the remote signer. */
  async nip44Decrypt(pubkey: string, ciphertext: string): Promise<string> {
    const signer = this.ensureConnectedSigner();
    try {
      return await signer.nip44Decrypt(pubkey, ciphertext);
    } catch (err) {
      throw new UnoConnectError(
        'sign_rejected',
        err instanceof Error ? err.message : 'nip44 decrypt rejected',
        err,
      );
    }
  }

  /**
   * Return the relay set the SDK is using to talk to the signer. NIP-07
   * shape: `{ [url]: { read, write } }`. We mark every relay as both
   * read and write since the signer transport uses bidirectional channels.
   */
  getRelays(): Record<string, { read: boolean; write: boolean }> {
    const out: Record<string, { read: boolean; write: boolean }> = {};
    for (const url of this.options.relays) {
      out[url] = { read: true, write: true };
    }
    return out;
  }

  private ensureConnectedSigner(): NostrConnectSigner {
    if (!this.signer || !this.currentIdentity) {
      throw new UnoConnectError('not_connected', 'Call connect() before signer methods');
    }
    return this.signer;
  }

  /**
   * Disconnect and clear local session state. Best-effort — relay errors
   * are swallowed so we always return to a clean state locally.
   */
  async disconnect(): Promise<void> {
    if (this.signer) {
      try {
        await this.signer.close();
      } catch {
        /* ignore */
      }
    }
    this.signer = null;
    this.clientPrivateKeyHex = null;
    this.currentIdentity = null;
    await clearSession(this.storage, this.options.appName);
    this.notifyIdentityChange(null);
  }

  /**
   * Uno extension. Re-pair to swap the active identity without re-rendering
   * the connect modal from scratch. Today this is implemented as
   * `disconnect()` + `connect()` — Uno extension because standard NIP-46
   * doesn't have a switch verb yet.
   */
  async switchIdentity(): Promise<ConnectedIdentity> {
    await this.disconnect();
    return this.connect();
  }

  /**
   * Restore a previously-persisted session from storage. Returns `null`
   * if no session exists or it could not be revived. Apps SHOULD call
   * this on app boot before showing a "Sign in" button.
   */
  async restoreSession(): Promise<ConnectedIdentity | null> {
    const session = await loadSession(this.storage, this.options.appName);
    if (!session) return null;

    let clientSk: Uint8Array;
    try {
      clientSk = hexToBytes(session.clientSecret);
    } catch {
      await clearSession(this.storage, this.options.appName);
      return null;
    }

    const signer = new NostrConnectSigner({
      relays: session.relays,
      signer: new PrivateKeySigner(clientSk),
      remote: session.remote,
      pubkey: session.userPubkey,
      secret: session.secret,
      subscriptionMethod: defaultSubscriptionMethod,
      publishMethod: defaultPublishMethod,
    });

    try {
      await signer.open();
      // Sanity ping with timeout so a dead bunker doesn't hang.
      await this.withTimeout(signer.ping(), 5_000, 'sign_timeout');
    } catch {
      try {
        await signer.close();
      } catch {
        /* ignore */
      }
      this.notifyIdentityChange(null);
      return null;
    }

    this.signer = signer;
    this.clientPrivateKeyHex = session.clientSecret;
    this.currentIdentity = {
      pubkey: session.userPubkey,
      npub: nip19.npubEncode(session.userPubkey),
      ...(session.identity ?? {}),
    };
    this.notifyIdentityChange(this.currentIdentity);
    return this.currentIdentity;
  }

  // ---------- internals ----------

  private ensureSigner(): NostrConnectSigner {
    if (this.signer) return this.signer;
    const sk = generateSecretKey();
    this.clientPrivateKeyHex = bytesToHex(sk);
    this.signer = new NostrConnectSigner({
      relays: this.options.relays,
      signer: new PrivateKeySigner(sk),
      subscriptionMethod: defaultSubscriptionMethod,
      publishMethod: defaultPublishMethod,
    });
    return this.signer;
  }

  private async connectViaNostrConnect(
    signal?: AbortSignal,
  ): Promise<ConnectedIdentity> {
    const signer = this.ensureSigner();
    // Build URI eagerly so apps that called `buildConnectURI()` already
    // see the same URI used here.
    void this.buildConnectURI();

    try {
      await this.withTimeout(
        signer.waitForSigner(signal),
        this.options.connectTimeoutMs,
        'connect_timeout',
      );
    } catch (err) {
      await this.disconnect();
      if (err instanceof UnoConnectError) throw err;
      if (signal?.aborted) {
        throw new UnoConnectError('connect_aborted', 'connect() was aborted');
      }
      throw new UnoConnectError(
        'connect_timeout',
        err instanceof Error ? err.message : 'connect() timed out',
        err,
      );
    }

    return this.finishConnect();
  }

  private async connectViaBunker(
    bunkerURI: string,
    signal?: AbortSignal,
  ): Promise<ConnectedIdentity> {
    const parsed = parseBunkerURI(bunkerURI);
    const sk = generateSecretKey();
    this.clientPrivateKeyHex = bytesToHex(sk);

    const signer = new NostrConnectSigner({
      relays: parsed.relays,
      signer: new PrivateKeySigner(sk),
      remote: parsed.remote,
      secret: parsed.secret,
      subscriptionMethod: defaultSubscriptionMethod,
      publishMethod: defaultPublishMethod,
    });
    this.signer = signer;

    try {
      await signer.open();
      await this.withTimeout(
        signer.connect(parsed.secret, normalizePermissions(this.options.permissions)),
        this.options.connectTimeoutMs,
        'connect_timeout',
      );
    } catch (err) {
      await this.disconnect();
      if (err instanceof UnoConnectError) throw err;
      if (signal?.aborted) {
        throw new UnoConnectError('connect_aborted', 'connect() was aborted');
      }
      throw new UnoConnectError(
        'connect_timeout',
        err instanceof Error ? err.message : 'connect() timed out',
        err,
      );
    }

    return this.finishConnect();
  }

  private async finishConnect(): Promise<ConnectedIdentity> {
    const signer = this.signer;
    if (!signer || !this.clientPrivateKeyHex) {
      throw new UnoConnectError('not_connected', 'Internal: signer missing after connect');
    }

    const pubkey = await signer.getPublicKey();
    const identity: ConnectedIdentity = {
      pubkey,
      npub: nip19.npubEncode(pubkey),
    };
    // Uno-extension identity fields. Best-effort fetch: if the signer
    // exposes a custom `get_identity` style method in the future this is
    // where it would be plumbed. For now we leave name/color/avatar
    // undefined so apps degrade gracefully when paired with non-Uno
    // signers (nsec.app, Amber, etc.).
    this.currentIdentity = identity;

    await saveSession(this.storage, {
      version: 1,
      appName: this.options.appName,
      remote: signer.remote ?? pubkey,
      userPubkey: pubkey,
      clientSecret: this.clientPrivateKeyHex,
      relays: signer.relays,
      secret: signer.secret,
      createdAt: Date.now(),
    });

    this.notifyIdentityChange(identity);
    return identity;
  }

  private withTimeout<T>(
    promise: Promise<T>,
    ms: number,
    code: 'connect_timeout' | 'sign_timeout',
  ): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new UnoConnectError(code, `Operation timed out after ${ms}ms`));
      }, ms);
      promise.then(
        (v) => {
          clearTimeout(timer);
          resolve(v);
        },
        (err) => {
          clearTimeout(timer);
          reject(err);
        },
      );
    });
  }
}
