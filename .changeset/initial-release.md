---
"@nostr-uno/connect": minor
---

Initial v0.1 release.

- `UnoConnect` class wrapping `applesauce-signers` NIP-46 implementation
- `nostrconnect://` primary flow + `bunker://` paste fallback
- Pre-styled connect modal (framework-agnostic web component)
- Session persistence with pluggable storage adapter
- Permission scoping with human-readable labels (Uno extension)
- Typed error catalogue
- Identity-aware return shape with name + OKLCH color + avatar (Uno extension)
- 3.19 KB gzipped core (excluding shared Nostr deps)
