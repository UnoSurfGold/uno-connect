# SvelteKit Quickstart

A 5-minute "sign in + sign event" demo of [`@nostr-uno/connect-svelte`](../../packages/svelte).

## Run

```sh
pnpm install
pnpm --filter uno-connect-svelte-quickstart dev
```

Open `http://localhost:5173` and click "Sign in with Uno" — scan the QR
with the Uno mobile app to pair.

## What it shows

- `<UnoConnectButton>` — drop-in pairing button with auto-restore
- `<UnoConnectIdentityChip>` — minimal connected-identity badge
- `createUnoConnectStore` — reactive store wrapping the underlying client
- SSR disabled at the layout level (the SDK touches `window.crypto`
  and custom elements)

Source: `src/routes/+page.svelte`.
