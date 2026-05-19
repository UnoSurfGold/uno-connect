---
title: Concepts
description: NIP-46 in five minutes; the layered auth model; identity-aware UX.
---

## NIP-46 in five minutes

NIP-46 ("Nostr Connect" / remote signer) lets a Nostr **app** sign events without ever holding the user's private key. The key stays on a separate **signer** (Uno, nsec.app, Amber, etc.). The app and signer talk over a Nostr relay using encrypted DMs.

```
+------------+    nostrconnect:// QR     +----------------+
|  Your app  | ------------------------> |   User's Uno   |
|            |                            |   (signer)     |
| @nostr-uno |    <-- request/response -->|                |
|   /connect |          via NIP-46        |  holds nsec    |
+------------+                            +----------------+
                       ^
                       |
                 wss://relay.nostr.uno
                  (encrypted DMs)
```

Three things to know:

1. **Your app generates an ephemeral key pair** — the SDK creates one per pairing. It is *not* the user's identity, just a pseudonym for routing.
2. **The user's signer holds the real keys** — Uno never sends them over the wire.
3. **Permissions are scoped** — when the user pairs, they grant your app a specific list of permissions. The signer enforces them on every request.

The SDK handles steps 1 + 3. Step 2 is the user's existing signer app.

## The layered auth model

Different boundaries use different protocols. This is by design — each NIP is purpose-built.

| Boundary | Protocol | Status |
|---|---|---|
| App talks to Uno signer | **NIP-46** | What `@nostr-uno/connect` does |
| App talks to a Nostr-aware HTTP API | NIP-98 | Helper function exported separately |
| Local key unlock (inside the signer) | signer-specific (master password, biometrics) | Not visible to your app |

You should *not* be issuing JWTs, building session tokens, or running an auth backend just to sign Nostr events. NIP-46 already solves that — and that's the whole point of this SDK.

## Identity-aware UX (Uno extension)

Standard NIP-46 returns just a pubkey. Uno additionally exposes the *active identity's* name + OKLCH color + avatar URL alongside that pubkey, so host apps can render the right colour ring and label.

```ts
const identity = await uno.connect();
// identity.pubkey  - standard NIP-46
// identity.npub    - standard nostr-tools derivation
// identity.name    - Uno extension (e.g. "Social")
// identity.color   - Uno extension (e.g. "oklch(70% 0.18 55)")
// identity.avatar  - Uno extension (URL)
```

When paired with a non-Uno signer, name/color/avatar are simply `undefined`. Apps should degrade gracefully:

```ts
const ring = identity.color ?? 'currentColor';
const label = identity.name ?? identity.npub.slice(0, 14) + '...';
```

This pattern is a candidate for a future NIP proposal — see [Uno Extensions](/uno-extensions/).
