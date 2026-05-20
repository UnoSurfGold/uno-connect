# Uno Connect — Vue Quickstart

The 5-minute "first event" demo for [`@nostr-uno/connect-vue`](../../packages/vue), built on Vite + Vue 3 + `<script setup>`.

## Run it

```bash
pnpm install
pnpm --filter uno-connect-vue-quickstart dev
```

Open the printed URL in a browser, click "Sign in with Uno", and scan the QR with Uno (or paste a `bunker://` URI from nsec.app / Amber).

## What it shows

1. `useUnoConnect()` composable with reactive `identity`, `isConnected`, `error`.
2. `<UnoConnectButton>` as a drop-in pairing button.
3. `<UnoConnectIdentityChip>` rendering the connected identity once paired.
4. `signEvent()` producing a signed `kind: 1` note.
