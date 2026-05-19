---
title: NIP Alignment
description: Which NIPs the SDK uses and how.
---

The SDK is a NIP-46 client wrapper. It uses several NIPs together; this page is the canonical reference.

| NIP | Use | Status in SDK |
|---|---|---|
| [NIP-46](https://github.com/nostr-protocol/nips/blob/master/46.md) Nostr Connect / Remote Signer | Core wire protocol — every method goes through it | **Mandatory** in every package |
| [NIP-07](https://github.com/nostr-protocol/nips/blob/master/07.md) `window.nostr` | Compat shim so existing apps using `window.nostr` work without refactor | **Optional**: `@nostr-uno/connect-nip07-shim` |
| [NIP-98](https://github.com/nostr-protocol/nips/blob/master/98.md) HTTP Auth | If your app calls Uno-side HTTP APIs (e.g. `api.nostr.uno`) | **Helper** function exported by core; not required for pure signing |
| [NIP-44](https://github.com/nostr-protocol/nips/blob/master/44.md) v2 Encryption | NIP-46 message encryption (NDK / applesauce handle this internally) | **Inherited** |
| [NIP-19](https://github.com/nostr-protocol/nips/blob/master/19.md) bech32 encoding | `npub` derivation on returned identities | **Inherited** via nostr-tools |
| [NIP-89](https://github.com/nostr-protocol/nips/blob/master/89.md) Handler Announcements | Opt-in: auto-publish so integrating apps surface in Uno's launcher | **Optional**: `{publishNIP89: true}` flag |

## What the SDK does *not* do

- **Issue JWTs.** Don't. NIP-46 is the auth model — no separate session tokens.
- **Run an auth backend.** Don't need one. Signing happens via the user's signer, not your server.
- **Hold the user's nsec.** Never. The whole point of NIP-46 is the key stays on the signer.
- **Manage publishing.** This is an auth SDK. Use your favourite relay client (NDK, applesauce-relay, raw nostr-tools) to publish the signed events.

## What you might add alongside it

- A relay client (NDK, applesauce-relay, nostr-tools `SimplePool`) for publishing
- A profile / metadata library (NDK has one; or use your own kind-0 cache)
- For HTTP backends: `nip98` helpers from nostr-tools to sign Authorization headers
