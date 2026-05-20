# @nostr-uno/connect-nip07-shim

Drop-in [`window.nostr` (NIP-07)](https://github.com/nostr-protocol/nips/blob/master/07.md) shim backed by Uno's NIP-46 remote signer.

**For**: legacy Nostr web apps that already call `window.nostr.signEvent(...)` and want zero-refactor Uno adoption.

**Size**: ~930 bytes gzipped (core external).

## Why

A huge fraction of Nostr web apps use NIP-07 today (Alby, nos2x, the in-page injected `window.nostr` object). With this shim, those apps can support Uno without changing a single line of business logic.

```ts
import { installUnoNostrShim } from '@nostr-uno/connect-nip07-shim';

installUnoNostrShim({ appName: 'My Legacy App' });

// existing code, untouched:
const pk = await window.nostr.getPublicKey();
const signed = await window.nostr.signEvent({ kind: 1, content: 'gm', tags: [] });
```

The first call to any `window.nostr.*` method that needs a signer triggers the Uno connect flow. Subsequent calls reuse the session.

## Install

```bash
pnpm add @nostr-uno/connect-nip07-shim @nostr-uno/connect
# or npm install / yarn add
```

## Single `<script>` tag (UMD-style usage)

For apps not using a bundler, expose the install function from a tiny inline shim:

```html
<script type="module">
  import { installUnoNostrShim } from 'https://esm.sh/@nostr-uno/connect-nip07-shim';
  installUnoNostrShim({ appName: 'My App' });
</script>
```

## Coexistence with browser extensions

By default the shim **refuses to overwrite** an existing `window.nostr` so users with Alby or nos2x keep their extension. Three install modes:

```ts
// 1. Default — only install if window.nostr is empty.
installUnoNostrShim({ appName: 'App' });

// 2. asFallback — same as default but more explicit.
installUnoNostrShim({ appName: 'App', asFallback: true });

// 3. force — always overwrite, even if an extension is already there.
installUnoNostrShim({ appName: 'App', force: true });
```

The function returns an `InstallShimResult` so you can tell which path was taken:

```ts
const { installed, reason, uninstall } = installUnoNostrShim({ appName: 'App' });
if (!installed) console.info('Shim skipped:', reason);
```

Reasons:

| Reason | Meaning |
|---|---|
| `existing_provider` | A different `window.nostr` was already there. |
| `already_shimmed`   | This exact shim is already mounted (re-imports are safe). |
| `no_global`         | No global target available (SSR, sandbox). |

## Re-install / hot-module replacement

Re-importing the package is safe. The shim marks its provider with a hidden Symbol so subsequent installs detect themselves and become no-ops.

To explicitly remove the shim:

```ts
const result = installUnoNostrShim({ appName: 'App' });
// ...later
result.uninstall();
```

`uninstall()` restores whatever was at `window.nostr` before — including `undefined`.

## NIP-07 surface coverage

| Method | Status |
|---|---|
| `getPublicKey()` | Yes |
| `signEvent(template)` | Yes |
| `getRelays()` | Yes |
| `nip04.encrypt(pubkey, plaintext)` | Yes |
| `nip04.decrypt(pubkey, ciphertext)` | Yes |
| `nip44.encrypt(pubkey, plaintext)` | Yes |
| `nip44.decrypt(pubkey, ciphertext)` | Yes |

All methods route to the same single `UnoConnect` instance, so a flurry of concurrent first-callers (e.g. `getPublicKey()` and `signEvent()` running in parallel at app boot) share one connect modal, not several.

## Advanced — bring your own client

If your app already constructs an `UnoConnect` for other reasons (e.g. an in-app "Switch identity" button), pass it in:

```ts
import { UnoConnect } from '@nostr-uno/connect';
import { installUnoNostrShim } from '@nostr-uno/connect-nip07-shim';

const client = new UnoConnect({ appName: 'App', permissions: ['sign_event:1'] });
installUnoNostrShim({ appName: 'App', client });

// Now window.nostr and your own UnoConnect call sites share one session.
```

## TypeScript

If you see `Property 'nostr' does not exist on type 'Window'` errors in TS strict mode, add a global declaration:

```ts
// types/window-nostr.d.ts
import type { Nip07Provider } from '@nostr-uno/connect-nip07-shim';
declare global {
  interface Window {
    nostr?: Nip07Provider;
  }
}
```

## License

MIT
