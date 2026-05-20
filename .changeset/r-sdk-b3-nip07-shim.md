---
'@nostr-uno/connect-nip07-shim': minor
'@nostr-uno/connect': minor
---

Initial release of the NIP-07 `window.nostr` shim and supporting core changes.

`@nostr-uno/connect-nip07-shim`:
- `installUnoNostrShim(options)` installs a `window.nostr`-shaped provider backed by `UnoConnect` (NIP-46).
- Full NIP-07 surface: `getPublicKey`, `signEvent`, `getRelays`, `nip04.encrypt/decrypt`, `nip44.encrypt/decrypt`.
- Lazy connection: first call triggers the connect modal; subsequent calls reuse the session.
- Concurrent first-callers share one in-flight connect promise (no duplicate modals).
- Coexistence modes: default (refuse to clobber an existing `window.nostr`), `asFallback: true` (same, explicit), `force: true` (overwrite anything).
- Idempotent: re-installing the shim against itself is a no-op.
- `uninstall()` helper restores the prior `window.nostr` (including `undefined`).
- ~930 bytes gzipped (core external), 98% line / 97% branch coverage.

`@nostr-uno/connect` (core, additive only):
- New public methods on `UnoConnect`: `nip04Encrypt`, `nip04Decrypt`, `nip44Encrypt`, `nip44Decrypt`, `getRelays`.
