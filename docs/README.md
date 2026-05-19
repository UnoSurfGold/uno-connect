# uno-connect docs

Astro Starlight docs site for `@nostr-uno/connect`.

## Pages

- `src/content/docs/index.md` - Splash + 15-line example
- `src/content/docs/getting-started.md` - Five-minute walkthrough
- `src/content/docs/concepts.md` - NIP-46 in five minutes; layered auth model
- `src/content/docs/api.md` - Full API reference
- `src/content/docs/uno-extensions.md` - Clearly-labeled Uno extensions
- `src/content/docs/nip-alignment.md` - Which NIPs are used and how

## Run locally

```bash
pnpm --filter uno-connect-docs install   # downloads Astro (~300MB)
pnpm --filter uno-connect-docs dev
```

## Deploy

Deferred until Phase B adapters land — no point in surfacing partial docs to `docs.nostr.uno` yet. When ready, deploy to Cloudflare Pages with these settings:

- Build command: `pnpm --filter uno-connect-docs build`
- Build output: `docs/dist`
- Build env: `NODE_VERSION=22`
