# React Quickstart

5-minute "Sign in with Uno + sign a kind:1 note" demo using
[`@nostr-uno/connect-react`](../../packages/react).

## Run

From the monorepo root:

```bash
pnpm install
pnpm --filter @nostr-uno/connect build
pnpm --filter @nostr-uno/connect-react build
pnpm --filter uno-connect-react-quickstart dev
```

Then open the URL Vite prints. Click "Sign in with Uno", scan the QR with
the Uno app, and your identity (name + OKLCH color) appears in the chip.
Click "Sign a kind:1 note" to round-trip an event through NIP-46.

## How it works

- `<UnoConnectProvider>` constructs a single `UnoConnect` and publishes
  its state via context.
- `<UnoConnectButton>` renders the sign-in CTA. When connected, it shows
  the identity name + uses the identity's OKLCH color as the button bg.
- `<UnoConnectIdentityChip>` renders the avatar + name with the OKLCH
  identity ring.
- `useUnoConnect()` exposes `signEvent`, `disconnect`, `identity`,
  `isConnected`, `pending`, and `error` to your components.

No JWT, no auth backend, no API key. Just NIP-46 end to end.
