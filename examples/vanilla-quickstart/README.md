# vanilla-quickstart

The 5-minute "first signed event" demo for `@nostr-uno/connect`.

## Run it

```bash
pnpm install
pnpm --filter uno-connect-vanilla-quickstart dev
```

Open the printed URL, click "Sign in with Uno", scan the QR with the Uno app, then click "Sign a kind:1 note".

## What's in it

`src/main.ts` is ~50 lines including comments. The auth dance is:

```ts
import { UnoConnect } from '@nostr-uno/connect';
import { openConnectModal } from '@nostr-uno/connect/modal';

const uno = new UnoConnect({
  appName: 'My App',
  permissions: ['sign_event:1'],
});

await openConnectModal(uno);     // QR + bunker paste
const signed = await uno.signEvent({ kind: 1, content: 'gm', tags: [] });
```

That's it. No JWT, no auth backend, no API key.
