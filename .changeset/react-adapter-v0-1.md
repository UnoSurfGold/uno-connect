---
"@nostr-uno/connect-react": minor
"@nostr-uno/connect": minor
---

**@nostr-uno/connect-react v0.1.0** - React adapter for `@nostr-uno/connect`.

Phase B2 ships:

- `<UnoConnectProvider>` - single-instance provider, SSR-safe, Next.js App Router compatible (`'use client'` baked in).
- `useUnoConnect()` - hook exposing `identity`, `connect`, `disconnect`, `signEvent`, `isConnected`, `pending`, `error`.
- `<UnoConnectButton>` - drop-in "Sign in with Uno" with identity-aware OKLCH color theming. Works in-provider or standalone.
- `<UnoConnectIdentityChip>` - avatar + name + OKLCH ring component for displaying the connected identity.

Targets React 18 and 19. Bundle: 2.57 KB gzipped (8 KB budget). 29 tests pass / 85% statement coverage. Example at `examples/react-quickstart`.

**@nostr-uno/connect** gains `UnoConnect#addIdentityListener(fn)` so framework adapters (React / Svelte / Vue) can subscribe to identity changes without contending for the single `onIdentityChange` constructor option.
