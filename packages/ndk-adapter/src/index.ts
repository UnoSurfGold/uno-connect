/**
 * @nostr-uno/connect-ndk — NDK signer adapter for @nostr-uno/connect.
 *
 * Plug Uno into any app that already uses NDK:
 *
 * ```ts
 * import NDK from '@nostr-dev-kit/ndk';
 * import { UnoNDKSigner } from '@nostr-uno/connect-ndk';
 *
 * const ndk = new NDK({ explicitRelayUrls: ['wss://relay.example'] });
 * ndk.signer = new UnoNDKSigner({ appName: 'My App' });
 * await ndk.signer.blockUntilReady();
 * await ndk.connect();
 * ```
 *
 * NDK is a peer dependency — the consumer's installed version is used.
 * Compatible with NDK >=2.18 and <4.
 */

// Scaffold placeholder. Real exports land in NDK-002.
export {};
