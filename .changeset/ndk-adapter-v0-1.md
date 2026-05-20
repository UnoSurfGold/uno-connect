---
'@nostr-uno/connect-ndk': minor
---

Initial release of `@nostr-uno/connect-ndk` — NDK signer adapter for
`@nostr-uno/connect`. Drop Uno auth into any NDK app with two lines:

```ts
import NDK from '@nostr-dev-kit/ndk';
import { UnoNDKSigner } from '@nostr-uno/connect-ndk';

const ndk = new NDK({ explicitRelayUrls: [...] });
ndk.signer = new UnoNDKSigner({ appName: 'My App' });
await ndk.signer.blockUntilReady();
```

`UnoNDKSigner` implements the full `NDKSigner` interface — `pubkey`,
`userSync`, `blockUntilReady`, `user`, `sign`, `encrypt` / `decrypt`
(NIP-04 + NIP-44), `relays`, `encryptionEnabled`, `toPayload`. The
interface is byte-identical between NDK 2.18 and NDK 3.x, so a single
adapter binary covers both — `@nostr-dev-kit/ndk` is declared as a
peer dependency with range `>=2.18 <4`.

Uno-specific extensions for advanced consumers: pass `{ client }` to
share a single `UnoConnect` with a React/Svelte/Vue UI adapter,
`onIdentityChange(fn)` subscribe pass-through, `unoClient` escape
hatch, and `dispose({ disconnect? })` for clean teardown.

Identity-switch aware: when the user picks a new identity inside Uno,
`signer.pubkey` / `signer.userSync` / the next `signer.user()` all
return the new pubkey. Apps that hold long-lived NDK caches keyed on
the signer pubkey (outbox routes, NIP-42 AUTH sessions, etc.) should
rebuild NDK on a switch — see the README for the recommended pattern.

Bundle: ~1 KB gzipped with NDK + core externalized (4 KB budget).
32 tests / 8 suites / 98.5% statement coverage. Runnable example at
`examples/ndk-quickstart/`.
