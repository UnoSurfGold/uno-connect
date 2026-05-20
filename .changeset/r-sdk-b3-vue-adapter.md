---
'@nostr-uno/connect-vue': minor
---

Initial release of the Vue 3 adapter for `@nostr-uno/connect`.

- `useUnoConnect()` Composition API hook with reactive `identity`, `isConnected`, `isPending`, and `error` refs.
- `<UnoConnectButton>` drop-in pairing button with avatar, `connect` / `disconnect` / `error` emits, default slot.
- `<UnoConnectProvider>` for sharing a single `UnoConnect` instance across a component tree via Vue's `provide()` API.
- `<UnoConnectIdentityChip>` avatar-and-name chip that renders only when connected.
- Subscribes via the new core `addIdentityListener` API so multiple Vue components can coexist on one client.
- ~2.3 KB gzipped (Vue + core external), SSR-safe for Nuxt 3.
