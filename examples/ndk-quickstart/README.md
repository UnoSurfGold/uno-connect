# NDK + Uno quickstart

5-minute demo of plugging Uno auth into an NDK app via
`@nostr-uno/connect-ndk`.

## Run

```bash
pnpm install
pnpm --filter uno-connect-ndk-quickstart dev
```

Then open the printed URL (usually `http://localhost:5180`) and:

1. Click "Sign in with Uno" — scan QR or paste a `bunker://` URI.
2. Click "Build & sign NDK event" — NDK constructs an `NDKEvent`,
   `event.sign()` routes through `UnoNDKSigner` over NIP-46, and
   the signed event is logged.

## What this shows

```ts
import NDK, { NDKEvent } from '@nostr-dev-kit/ndk';
import { UnoNDKSigner } from '@nostr-uno/connect-ndk';

const ndk = new NDK({ explicitRelayUrls: [...] });

ndk.signer = new UnoNDKSigner({
  appName: 'NDK Quickstart',
  permissions: ['sign_event:1'],
});

await ndk.signer.blockUntilReady(); // user pairs with Uno
await ndk.connect();

const event = new NDKEvent(ndk, { kind: 1, content: 'gm', tags: [] });
await event.sign(); // signed via Uno over NIP-46
// await event.publish(); // would broadcast to the explicit relays
```

Apps with existing NDK code only need to swap their signer
construction — `event.publish()`, NIP-42 AUTH (`reconnectWithAuth`
etc.), outbox model, and the rest of NDK keep working unmodified.
