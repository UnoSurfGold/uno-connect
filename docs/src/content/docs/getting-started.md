---
title: Getting Started
description: Ship "Sign in with Uno" in five minutes.
---

## 1. Install

```bash
npm install @nostr-uno/connect
# or pnpm add @nostr-uno/connect / yarn add @nostr-uno/connect
```

`@nostr-uno/connect` is a NIP-46 client wrapper. The wire protocol is NIP-46 end-to-end — no JWT, no session tokens, no new infrastructure.

## 2. Construct an `UnoConnect`

```ts
import { UnoConnect } from '@nostr-uno/connect';

const uno = new UnoConnect({
  appName: 'My App',                    // shown to the user during pairing
  appUrl: window.location.origin,       // optional, populates app metadata
  permissions: ['sign_event:1'],        // what you want to do on the user's behalf
  onIdentityChange(identity) {          // optional reactive hook
    console.log('Identity changed:', identity);
  },
});
```

### Permission strings

Plain strings follow NIP-46 syntax: `method` or `method:argument`.

Common values:

| Permission | What it does |
|---|---|
| `get_public_key` | Read the user's pubkey |
| `sign_event:1` | Sign kind-1 text notes |
| `sign_event:7` | Sign kind-7 reactions |
| `nip04_encrypt` | Encrypt legacy DMs |
| `nip44_encrypt` | Encrypt modern messages |

Or use the **Uno extension** object form for human-readable labels:

```ts
permissions: [
  { method: 'sign_event', kind: 1, label: 'Post notes as you' },
  { method: 'nip44_encrypt', label: 'Send DMs as you' },
]
```

## 3. Show the connect modal

The bundled modal is a vanilla web component (works in any framework, or none).

```ts
import { openConnectModal } from '@nostr-uno/connect/modal';

const identity = await openConnectModal(uno);
console.log('Connected as', identity.npub);
```

The modal renders a QR code (for scanning with Uno) plus a paste field for `bunker://` URIs from other signers (nsec.app, Amber, etc.).

If you want to render your own UI instead:

```ts
const { uri } = uno.buildConnectURI();  // render this as your own QR
await uno.connect();                    // resolves when the user pairs
```

## 4. Sign an event

```ts
const signed = await uno.signEvent({
  kind: 1,
  content: 'gm nostr',
  tags: [],
});
// signed.id, signed.sig, signed.pubkey, etc.
```

Publish `signed` to your relays however you like — the SDK is auth only, not a publishing client.

## 5. Persist the session

On app boot:

```ts
const restored = await uno.restoreSession();
if (restored) {
  // user is already signed in
} else {
  // show "Sign in with Uno" button
}
```

To sign the user out:

```ts
await uno.disconnect();
```

## 6. (Optional) Customize the relay

By default the SDK uses `wss://relay.nostr.uno`. Override with your own relay set:

```ts
new UnoConnect({
  appName: 'My App',
  relays: ['wss://relay.example.com', 'wss://relay2.example.com'],
});
```

## That's the whole API

Five public methods (`connect`, `signEvent`, `disconnect`, `restoreSession`, `switchIdentity`) plus three getters (`isConnected`, `getPublicKey`, `getConnectedIdentity`).

See [API Reference](/api/) for full signatures.
