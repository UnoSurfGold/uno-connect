# @nostr-uno/connect-svelte

> Svelte 5 adapter for [`@nostr-uno/connect`](../core). Drop-in NIP-46
> "Sign in with Uno" for SvelteKit and plain Svelte 5 apps.

## Install

```sh
pnpm add @nostr-uno/connect @nostr-uno/connect-svelte
```

Peers: `svelte@^5`, `@nostr-uno/connect`.

## 60-second quickstart

```svelte
<script lang="ts">
  import { UnoConnectButton, type ConnectedIdentity } from '@nostr-uno/connect-svelte';

  let identity = $state<ConnectedIdentity | null>(null);
</script>

<UnoConnectButton
  appName="My App"
  permissions={['sign_event:1']}
  onConnect={(id) => (identity = id)}
  onDisconnect={() => (identity = null)}
  onError={(err) => console.error(err)}
/>

{#if identity}
  <p>Connected as {identity.npub}</p>
{/if}
```

Click the button to render the QR + bunker fallback modal. After the
user pairs with the Uno app, `onConnect` fires with a `ConnectedIdentity`
(`pubkey`, `npub`, and — when paired with Uno — `name`, `color`, `avatar`).

## Components

### `<UnoConnectButton>`

A pre-styled button that owns its own `UnoConnect` instance. Renders
"Sign in with Uno" when disconnected and an OKLCH-ring chip with the
identity name when connected. Click the chip to disconnect.

Props:

| Prop | Type | Default |
|------|------|---------|
| `appName` | `string` | (required) |
| `appUrl` | `string` | `undefined` |
| `appIcon` | `string` | `undefined` |
| `permissions` | `NostrConnectPermission[]` | `undefined` |
| `relays` | `string[]` | `['wss://relay.nostr.uno']` |
| `autoRestore` | `boolean` | `true` |
| `client` | `UnoConnect` | `undefined` (bring your own instance) |
| `class` | `string` | `''` |
| `style` | `string` | `''` |
| `onConnect` | `(id) => void` | — |
| `onDisconnect` | `() => void` | — |
| `onError` | `(err: Error) => void` | — |

The default label is overridable via the default snippet:
`<UnoConnectButton appName="..."><span>Custom label</span></UnoConnectButton>`.

### `<UnoConnectModal>`

Standalone modal for apps that want the QR UI without the button.
Bindable `open` prop. When set to `true`, the modal opens and resolves
via the same `onConnect`/`onClose`/`onError` callbacks.

```svelte
<script lang="ts">
  import { UnoConnectModal } from '@nostr-uno/connect-svelte';
  let open = $state(false);
</script>

<button onclick={() => (open = true)}>Open</button>
<UnoConnectModal bind:open appName="My App" onConnect={...} />
```

### `<UnoConnectIdentityChip>`

Tiny identity badge — avatar (or initial fallback) + name + OKLCH color
ring. Renders nothing when `identity` is `null`. Pass `onclick` to make
it interactive (e.g. open an identity switcher).

```svelte
<UnoConnectIdentityChip identity={$uno.identity} onclick={openSwitcher} />
```

## Reactive store

For apps that want to share connection state across components:

```svelte
<script lang="ts">
  import { onMount } from 'svelte';
  import { createUnoConnectStore } from '@nostr-uno/connect-svelte';

  const uno = createUnoConnectStore({
    appName: 'My App',
    permissions: ['sign_event:1'],
  });

  onMount(() => void uno.restore());

  async function post() {
    const signed = await uno.signEvent({ kind: 1, content: 'gm', tags: [] });
    console.log(signed);
  }
</script>

{#if $uno.identity}
  <p>You are {$uno.identity.npub}</p>
  <button onclick={post}>Post</button>
{:else}
  <button onclick={() => uno.connect()}>Sign in with Uno</button>
{/if}
```

Each `createUnoConnectStore()` call returns its own writable store and a
private `UnoConnect` instance — multi-instance safe.

## SvelteKit + SSR

The SDK depends on `window.crypto`, `localStorage`, and custom elements,
so it must run client-side. The recommended pattern is to disable SSR
for any route that imports the adapter:

```ts
// src/routes/+layout.ts
export const ssr = false;
```

All components ship `typeof window !== 'undefined'` guards so importing
them at module load is safe even when SSR is on — they just no-op on the
server.

## Theming

Override CSS custom properties to match your design system:

```css
:root {
  --uno-connect-accent: oklch(70% 0.18 145); /* Dev identity green */
  --uno-connect-bg: #fff;
  --uno-connect-fg: #111;
}
```

## Example

A runnable SvelteKit demo lives at
[`examples/svelte-quickstart/`](../../examples/svelte-quickstart).

```sh
pnpm install
pnpm --filter uno-connect-svelte-quickstart dev
```

## License

MIT
