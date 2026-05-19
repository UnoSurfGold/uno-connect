---
title: Uno Extensions
description: Patterns beyond standard NIPs, clearly demarcated.
---

> **Why this page exists.** The SDK has a few capabilities that aren't part of any current NIP. We label them clearly so apps know what's portable vs Uno-specific.

## What counts as a Uno extension

Anything that goes beyond a NIP that's currently in `nostr-protocol/nips`. Each extension is documented with its standardisation prospects so other Nostr apps know which ones to expect more broadly.

## Extension 1: Identity-aware return UX

**What it does.** Returns the user's display name, OKLCH colour ring, and avatar alongside the standard pubkey + npub.

```ts
const identity = await uno.connect();
identity.name    // "Social"
identity.color   // "oklch(70% 0.18 55)"
identity.avatar  // "https://..."
```

**Why it matters.** Multi-identity signers (Uno is the main one) let users pair a single app with one identity. Without this, the host app has to make a second round-trip to look up profile metadata, and it never knows which *of the user's* identities is active.

**Portability.** When paired with a non-Uno signer (nsec.app, Amber, etc.), `name`/`color`/`avatar` are simply `undefined`. Apps should treat them as optional and degrade gracefully.

**Standardisation prospects.** Strong candidate for a NIP. Other multi-identity signers (notably Amber-with-profiles) could implement the same return shape.

## Extension 2: Switch identity without re-pair

**What it does.** `uno.switchIdentity()` lets the user swap the active identity on an existing paired connection.

**Today.** Implemented as `disconnect()` + `connect()`. The user re-scans the QR to pick a different identity.

**Long-term.** Native protocol verb (`switch_identity` method) once the signer supports it.

**Standardisation prospects.** Maybe — depends whether other signers want this. Most single-identity signers (nsec.app, Amber's default mode) wouldn't need it.

## Extension 3: Human-readable permission strings

**What it does.** Permissions can be passed as objects with a human-readable `label`:

```ts
permissions: [
  { method: 'sign_event', kind: 1, label: 'Post text notes as you' },
  { method: 'nip44_encrypt', label: 'Send DMs as you' },
]
```

The label is rendered verbatim by Uno's permission consent UI.

**Portability.** Plain-string permissions (`"sign_event:1"`) still work and are the standard NIP-46 form. The object form is purely an SDK ergonomic.

**Standardisation prospects.** Strong candidate for a NIP. A standard human-readable permission catalog would help every signer's consent UI.

## Extension 4: Opt-in NIP-89 app handler announcement

**What it does.** When you pass `publishNIP89: true`, the SDK publishes a `kind:31989` / `kind:31990` event on first connect, registering your app as an "available handler" in Uno's app launcher.

**Portability.** Uses standard NIP-89 events — any catalog that ingests `kind:31989/31990` can consume them. The "opinionated default" is the Uno-specific part.

**Default.** `false` — opt in only if you want the discovery boost.

## What's *not* a Uno extension

The wire protocol. The encryption. The pairing handshake. The session model. These are all standard NIP-46 + NIP-44. Any compliant signer works.
