---
title: uno-connect
description: Drop-in NIP-46 client SDK with identity-aware UX. Sign in with Uno.
template: splash
hero:
  title: Sign in with Uno
  tagline: A drop-in NIP-46 client SDK. ~3KB. No JWT. No auth backend. Just NIP-46.
  actions:
    - text: Get started
      link: /getting-started/
      icon: right-arrow
      variant: primary
    - text: View on GitHub
      link: https://github.com/UnoSurfGold/uno-connect
      icon: external
---

## What you ship in 15 lines of code

```ts
import { UnoConnect } from '@nostr-uno/connect';
import { openConnectModal } from '@nostr-uno/connect/modal';

const uno = new UnoConnect({
  appName: 'My App',
  permissions: ['sign_event:1'],
});

const identity = await openConnectModal(uno);
const signed = await uno.signEvent({
  kind: 1,
  content: 'gm nostr',
  tags: [],
});
```

That's it. No JWT, no session tokens, no new infrastructure.

## What's in the box

- **NIP-46 wire protocol** — wraps `applesauce-signers`, relay-agnostic
- **`nostrconnect://` primary, `bunker://` fallback** — works with Uno, nsec.app, Amber
- **Pre-styled connect modal** — framework-agnostic web component, themeable via CSS custom properties
- **Session persistence** — `localStorage` default, BYO storage adapter for SSR / Capacitor
- **Identity-aware UX** (Uno extension) — host app receives name + OKLCH color + avatar alongside pubkey
- **Human-readable permissions** (Uno extension) — "Post text notes as you" alongside `sign:kind:1`
- **3.19 KB gzipped core** — Nostr deps shared with the rest of your app
