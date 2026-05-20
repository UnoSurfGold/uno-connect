---
'@nostr-uno/connect-svelte': minor
---

Initial release of `@nostr-uno/connect-svelte` — Svelte 5 adapter for
`@nostr-uno/connect`.

Three runes-mode components:

- `<UnoConnectButton appName="..." onConnect={...}>` — drop-in
  "Sign in with Uno" button with auto-restore.
- `<UnoConnectModal bind:open ...>` — standalone modal driven by a
  bindable open prop.
- `<UnoConnectIdentityChip identity={...}>` — minimal identity badge
  (avatar / initial / name / OKLCH ring).

Plus `createUnoConnectStore(options)`, a writable store wrapping a
`UnoConnect` instance via the core's `addIdentityListener` API. Each
store is multi-instance safe and works with `$store` reactivity.

SSR-safe — all DOM access guarded with `typeof window` checks. Bundle:
6.83 KB gzipped (excludes core + svelte). Tests: 28 specs, 94.6% line
coverage on adapter code.

See `examples/svelte-quickstart/` for a runnable SvelteKit demo.
