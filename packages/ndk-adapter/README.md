# @nostr-uno/connect-ndk

NDK signer adapter for [`@nostr-uno/connect`](../core) — drop Uno
auth into any app that already uses NDK without changing your event
publishing, relay-auth, or outbox code.

[![bundle](https://img.shields.io/badge/bundle-%3C4KB%20gzipped-blue)](#bundle-size)
[![tests](https://img.shields.io/badge/tests-32%20passing-brightgreen)](#testing)

- NDK is a **peer dependency** — your installed version is used.
  Compatible with NDK `>=2.18` and `<4` (interface is identical
  between 2.x and 3.x).
- One concrete class: `UnoNDKSigner` implements the full `NDKSigner`
  interface (`pubkey`, `userSync`, `blockUntilReady`, `user`, `sign`,
  `encrypt` / `decrypt` for NIP-04 and NIP-44, `relays`,
  `encryptionEnabled`, `toPayload`).
- **< 4 KB gzipped** with NDK + core externalized.
- 90%+ statement coverage.

## Install

```bash
pnpm add @nostr-uno/connect-ndk @nostr-dev-kit/ndk
# or
npm install @nostr-uno/connect-ndk @nostr-dev-kit/ndk
```

`@nostr-uno/connect` ships as a direct dependency, so you do not
need to install it separately.

## Quickstart

```ts
import NDK from '@nostr-dev-kit/ndk';
import { UnoNDKSigner } from '@nostr-uno/connect-ndk';

const ndk = new NDK({
  explicitRelayUrls: ['wss://relay.damus.io', 'wss://relay.primal.net'],
});

ndk.signer = new UnoNDKSigner({
  appName: 'My App',
  permissions: ['sign_event:1', 'nip44_encrypt', 'nip44_decrypt'],
});

await ndk.signer.blockUntilReady(); // user pairs with Uno (QR / paste)
await ndk.connect();

// From here, NDK signs every event via Uno over NIP-46. No further
// changes to your existing NDK usage — event.publish(), zaps,
// NIP-42 AUTH, etc. all work unmodified.
const event = new NDKEvent(ndk, { kind: 1, content: 'gm', tags: [] });
await event.publish();
```

A complete runnable Node example lives in
[`examples/ndk-quickstart/`](../../examples/ndk-quickstart).

## Sharing one UnoConnect with a UI adapter

If your app uses one of the framework adapters (React / Svelte / Vue)
for the connect button, pass the same `UnoConnect` instance to the
NDK signer so identity-change listeners stay in sync:

```ts
import { UnoConnect } from '@nostr-uno/connect';
import { UnoNDKSigner } from '@nostr-uno/connect-ndk';

export const uno = new UnoConnect({ appName: 'My App' });

// In your UI layer (React example):
//   <UnoConnectProvider client={uno}>...</UnoConnectProvider>

// And for NDK:
ndk.signer = new UnoNDKSigner({ client: uno });
```

## Reacting to identity switches

The signer subscribes to `UnoConnect.addIdentityListener` internally,
so `signer.pubkey`, `signer.userSync`, and the next `signer.user()`
all return the new identity after a switch. **But NDK caches a lot of
state keyed on the signer's pubkey** — outbox routes, relay-AUTH
sessions, the user's relay list, etc. The recommended pattern after
a true identity switch is to rebuild NDK:

```ts
let ndk = makeNdk();

signer.onIdentityChange((identity) => {
  if (!identity) return;
  // Re-bootstrap NDK so caches are keyed against the new pubkey.
  ndk = makeNdk();
  ndk.signer = signer;
  ndk.connect();
});

function makeNdk() {
  const next = new NDK({ explicitRelayUrls: [...] });
  return next;
}
```

If your app only ever has one identity per session, you can ignore
this — the signer keeps `userSync` / `pubkey` accurate either way.

## NDK 2.x vs 3.x

The `NDKSigner` interface is byte-identical between NDK 2.18 and NDK
3.x (verified against `@nostr-dev-kit/ndk@2.18` and `@3.0.3`). Same
adapter binary works for both. Pin whichever NDK major your app uses.

## API

### `new UnoNDKSigner(options, ndk?)`

```ts
type UnoNDKSignerOptions =
  | UnoConnectOptions                  // signer builds its own UnoConnect
  | { client: UnoConnect };            // share an existing client

new UnoNDKSigner(options: UnoNDKSignerOptions, ndk?: NDK);
```

- When `ndk` is supplied, NDKUser instances returned by `user()` /
  `userSync` come from `ndk.getUser({ pubkey })` so they participate
  in NDK's user cache.

### NDKSigner contract

| Method | Notes |
|---|---|
| `pubkey` | Throws `Error("Not ready")` before pairing. |
| `userSync` | Throws `Error("User not ready")` before pairing. |
| `blockUntilReady()` | Triggers `UnoConnect.connect()`. Memoized — concurrent callers share one in-flight pairing. |
| `user()` | Cached after the first resolution; cache busts on identity switch. |
| `sign(event)` | Returns hex sig. Throws `UnoConnectError("sign_rejected")` on user rejection. |
| `encryptionEnabled(scheme?)` | Returns `['nip04', 'nip44']` (filtered by `scheme` if supplied). |
| `encrypt(recipient, value, scheme?)` | Defaults to `nip44`. `nip04` opt-in. Throws on unknown schemes. |
| `decrypt(sender, value, scheme?)` | Symmetric to `encrypt`. |
| `relays(ndk?)` | Returns `[]` when no `ndk` supplied; otherwise resolved via `ndk.pool.getRelay`. |
| `toPayload()` | Tagged `{ "type": "uno", "payload": "" }`. Non-restorable by design — re-pair via `UnoConnect.restoreSession()` instead. |

### Uno extensions

| Member | Notes |
|---|---|
| `unoClient` | The underlying `UnoConnect` instance. Escape hatch. |
| `onIdentityChange(fn)` | Subscribe to identity changes; returns an unsub fn. Equivalent to `unoClient.addIdentityListener(fn)`. |
| `disconnect()` | Convenience pass-through to `unoClient.disconnect()`. |
| `dispose({ disconnect? })` | Detach the internal identity listener. When `disconnect: true`, also tears down the wrapped client (default: leave shared client alive). |

## Bundle size

| Build | Raw ESM | Gzipped | Budget |
|---|---|---|---|
| `dist/index.js` (NDK + core external) | ~7 KB | **~1 KB** | 4 KB |

## Testing

```bash
pnpm --filter @nostr-uno/connect-ndk test
pnpm --filter @nostr-uno/connect-ndk test:coverage
```

32 tests / 8 suites / 98.5% statement coverage.

## License

MIT
