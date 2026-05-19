# uno-connect

> Drop-in NIP-46 client SDK that makes "Sign in with Uno" trivial for any Nostr app.

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![npm version](https://img.shields.io/npm/v/@nostr-uno/connect.svg)](https://www.npmjs.com/package/@nostr-uno/connect)

`@nostr-uno/connect` is a NIP-46 client wrapper with first-class identity-aware UX. Wire protocol is NIP-46 end-to-end. No JWT, no session tokens, no new infrastructure.

## Packages

| Package | Description | Status |
|---|---|---|
| [`@nostr-uno/connect`](./packages/core) | Vanilla TypeScript core | Phase A |
| [`@nostr-uno/connect-svelte`](./packages/svelte) | Svelte components + stores | Phase B1 |
| [`@nostr-uno/connect-react`](./packages/react) | React hooks + components | Phase B2 |
| [`@nostr-uno/connect-vue`](./packages/vue) | Vue composables + components | Phase B3 |
| [`@nostr-uno/connect-nip07-shim`](./packages/nip07-shim) | `window.nostr` compat shim | Phase B3 |
| [`@nostr-uno/connect-ndk`](./packages/ndk-adapter) | NDK 2.x bridge (optional) | Phase B |

## Quick start

```bash
npm install @nostr-uno/connect
```

```ts
import { UnoConnect } from '@nostr-uno/connect';

const uno = new UnoConnect({
  appName: 'My App',
  permissions: ['sign_event:1', 'sign_event:7'],
});

await uno.connect(); // shows QR or returns nostrconnect:// URI
const signed = await uno.signEvent({
  kind: 1,
  content: 'gm nostr',
  tags: [],
  created_at: Math.floor(Date.now() / 1000),
});
```

## NIP alignment

| NIP | Use | Status |
|---|---|---|
| **NIP-46** Remote Signer | Core wire protocol | Mandatory |
| **NIP-07** `window.nostr` | Compat shim for legacy adoption | Optional |
| **NIP-98** HTTP Auth | If host app calls Uno HTTP APIs | Helper |
| **NIP-44** v2 Encryption | NIP-46 message encryption | Inherited |
| **NIP-89** Handler Announcements | Opt-in auto-publish | Optional flag |

## Uno extensions

Patterns beyond standard NIPs. Each is clearly labeled "Uno extension" in the docs.

- **Identity-aware UX return** — pubkey + name + OKLCH color + avatar URL alongside pubkey
- **Switch identity without re-pair** — one paired session, multiple identities
- **Human-readable permission strings** — "Post text notes as you" alongside `sign:kind:1`
- **Opt-in NIP-89 auto-publish** — `{publishNIP89: true}` registers your app as a handler

## Development

```bash
pnpm install
pnpm build
pnpm test
pnpm lint
```

See `docs/` for the full developer guide.

## Licence

MIT
