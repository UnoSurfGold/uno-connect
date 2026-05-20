# @nostr-uno/connect-react

React adapter for [`@nostr-uno/connect`](../core) — the drop-in NIP-46
SDK with identity-aware UX. Sign in with Uno in three lines.

[![npm](https://img.shields.io/npm/v/@nostr-uno/connect-react.svg)](https://www.npmjs.com/package/@nostr-uno/connect-react)
[![bundle](https://img.shields.io/badge/bundle-%3C8KB%20gzipped-blue)](#bundle-size)
[![tests](https://img.shields.io/badge/tests-29%20passing-brightgreen)](#testing)

- 'use client' baked in — Next.js App Router safe out of the box.
- React 18 AND 19. No `forwardRef` workaround on 19; full back-compat to 18.
- SSR-safe: `UnoConnect` is constructed inside `useState` so it never runs on the server.
- < 8 KB gzipped (excluding peer deps + the lazy-loaded QR modal).
- 80%+ test coverage with `@testing-library/react` + happy-dom.

## Install

```bash
npm install @nostr-uno/connect-react @nostr-uno/connect
# or
pnpm add @nostr-uno/connect-react @nostr-uno/connect
```

React 18+ and `@nostr-uno/connect` are peer dependencies.

## Quickstart (Vite + React)

```bash
npm create vite@latest my-app -- --template react-ts
cd my-app
npm install @nostr-uno/connect-react @nostr-uno/connect
```

```tsx
// src/App.tsx
import { UnoConnectProvider, UnoConnectButton, useUnoConnect } from '@nostr-uno/connect-react';

export function App() {
  return (
    <UnoConnectProvider appName="My App" permissions={['sign_event:1']}>
      <SignArea />
    </UnoConnectProvider>
  );
}

function SignArea() {
  const { identity, signEvent, isConnected } = useUnoConnect();
  if (!isConnected) return <UnoConnectButton />;
  return (
    <button onClick={() => signEvent({ kind: 1, content: 'gm', tags: [] })}>
      Post note as {identity?.name ?? identity?.npub}
    </button>
  );
}
```

`npm run dev` → click → scan QR with Uno → done.

A complete working example lives in
[`examples/react-quickstart`](../../examples/react-quickstart).

## Quickstart (Next.js App Router)

The package is `'use client'`-tagged at the file level, so importing it
into a server component triggers the same client-boundary behavior as
any other client-only library. Make any page or component that uses
`useUnoConnect()` or renders `<UnoConnectButton>` a client component:

```tsx
// app/providers.tsx
'use client';
import { UnoConnectProvider } from '@nostr-uno/connect-react';
import type { ReactNode } from 'react';

export function Providers({ children }: { children: ReactNode }) {
  return (
    <UnoConnectProvider appName="My Next App" permissions={['sign_event:1']}>
      {children}
    </UnoConnectProvider>
  );
}
```

```tsx
// app/layout.tsx
import { Providers } from './providers';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
```

```tsx
// app/page.tsx — your sign-in flow
'use client';
import { UnoConnectButton, useUnoConnect } from '@nostr-uno/connect-react';

export default function Page() {
  const { identity } = useUnoConnect();
  return (
    <main>
      <UnoConnectButton />
      {identity ? <p>Hi {identity.name ?? identity.npub}</p> : null}
    </main>
  );
}
```

The `'use client'` directive on `app/page.tsx` is required because the
hook needs the React DOM client runtime.

## API

### `<UnoConnectProvider>`

Wrap your app (or any subtree) to share a single `UnoConnect` instance.

| Prop | Type | Default | Notes |
|---|---|---|---|
| `appName` | `string` | required | Shown to the user during pairing. |
| `appUrl` | `string` | undefined | Forwarded to the signer as app metadata. |
| `appIcon` | `string` | undefined | Forwarded to the signer as app metadata. |
| `permissions` | `NostrConnectPermission[]` | `[]` | NIP-46 permission strings or Uno-extension objects with `label`. |
| `relays` | `string[]` | `['wss://relay.nostr.uno']` | NIP-46 transport relays. |
| `connectTimeoutMs` | `number` | `60_000` | How long to wait for the signer to respond. |
| `storage` | `ConnectStorage` | `localStorageAdapter` | BYO storage (e.g. Capacitor Preferences for mobile). |
| `disableAutoRestore` | `boolean` | `false` | Skip the `restoreSession()` call on mount. |
| `onIdentityChange` | `(id) => void` | undefined | Optional user callback fired alongside the provider's internal handler. |

### `useUnoConnect()`

Returns:

```ts
{
  client: UnoConnect;                    // escape hatch for advanced use
  identity: ConnectedIdentity | null;
  isConnected: boolean;
  pending: boolean;
  error: UnoConnectError | Error | null;
  connect: () => Promise<ConnectedIdentity>;
  disconnect: () => Promise<void>;
  signEvent: (template: UnsignedNostrEvent) => Promise<SignedNostrEvent>;
}
```

Throws if called outside a `<UnoConnectProvider>`.

### `<UnoConnectButton>`

Pre-styled "Sign in with Uno" button. Works inside a provider, or
standalone with `appName` / `permissions` / `relays` props.

| Prop | Type | Notes |
|---|---|---|
| `appName` | `string` | Required for standalone mode. |
| `appUrl`, `permissions`, `relays` | — | Standalone mode only; ignored inside a provider. |
| `onConnect` | `(identity) => void` | Fired after successful pairing. |
| `onDisconnect` | `() => void` | Fired after the user clicks "disconnect". |
| `onError` | `(error) => void` | Any connect / disconnect failure. |
| `children` | `ReactNode` | Override the default label. |
| `className`, `style`, `type`, `disabled`, `onClick` | — | Forwarded to `<button>`. |

When connected, the button background uses the identity's OKLCH color
(Uno extension) and the label flips to `Disconnect <name>` (or
truncated npub).

### `<UnoConnectIdentityChip>`

Renders avatar + name + OKLCH ring. Reads from the nearest provider if
no `identity` prop is passed.

| Prop | Type | Default |
|---|---|---|
| `identity` | `ConnectedIdentity \| null` | nearest provider's identity |
| `size` | `number` | `28` (px) |
| `showLabel` | `boolean` | `true` |
| `className`, `style` | — | merged into the root `<span>`. |

Exposes `data-uno-identity-color`, `data-uno-identity-pubkey`, and
`data-uno-identity-chip` for theming / testing.

## SSR notes

- **All exports are client-only.** The package's `dist/index.js` and
  `dist/index.cjs` start with `'use client'` so Next.js routes the
  module into the client bundle automatically.
- The provider constructs `UnoConnect` inside `useState`'s lazy
  initializer, which runs once per mount and never on the server.
- `restoreSession()` runs from a `useEffect` (browser only).
- The connect modal is loaded with `import('@nostr-uno/connect/modal')`
  so the QR + web-component code only ships when the user clicks
  "Sign in".

## Bundle size

| Build | Raw ESM | Gzipped | Budget |
|---|---|---|---|
| `dist/index.js` (excluding peer deps) | ~12 KB | **2.57 KB** | 8 KB |

The modal (~3.8 KB gzipped) is a separate chunk loaded on demand.

## Testing

```bash
pnpm --filter @nostr-uno/connect-react test
pnpm --filter @nostr-uno/connect-react test:coverage
```

29 tests / 3 suites / 85% statement coverage as of `v0.1.0`.

## License

MIT
