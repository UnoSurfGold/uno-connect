# @nostr-uno/connect-vue

Vue 3 adapter for [`@nostr-uno/connect`](https://github.com/UnoSurfGold/uno-connect/tree/main/packages/core). "Sign in with Uno" for any Vue 3 or Nuxt app.

```ts
import { UnoConnectButton, useUnoConnect } from '@nostr-uno/connect-vue';
```

- `<UnoConnectButton>` — drop-in pairing button with avatar + identity name
- `useUnoConnect()` — Composition API hook with reactive `identity` / `isConnected` / `error`
- `<UnoConnectProvider>` — share a single client across a tree via provide/inject
- `<UnoConnectIdentityChip>` — small avatar chip for headers / menus

Bundle: ~2.3 KB gzipped (excluding Vue + core). Peer deps: `vue ^3.4.0`.

## Install

```bash
pnpm add @nostr-uno/connect-vue @nostr-uno/connect
# or npm install / yarn add — works the same
```

## Quickstart (Vite + Vue 3)

```vue
<script setup lang="ts">
import { UnoConnectButton } from '@nostr-uno/connect-vue';

function onConnect(identity: { npub: string; name?: string }): void {
  console.log('Connected as', identity.npub);
}
</script>

<template>
  <UnoConnectButton
    app-name="My Vue App"
    :permissions="['sign_event:1']"
    @connect="onConnect"
    @error="(e) => console.error(e)"
  />
</template>
```

That's it. Click the button, scan the QR with Uno, you're connected.

## Composable

```vue
<script setup lang="ts">
import { useUnoConnect } from '@nostr-uno/connect-vue';

const { identity, isConnected, signEvent, error } = useUnoConnect({
  appName: 'My Vue App',
  permissions: ['sign_event:1', 'sign_event:7'],
});

async function sendNote(): Promise<void> {
  const signed = await signEvent({ kind: 1, content: 'gm', tags: [] });
  console.log('signed', signed.id);
}
</script>

<template>
  <div>
    <p v-if="isConnected">Signed in as {{ identity?.name ?? identity?.npub }}</p>
    <button @click="sendNote" :disabled="!isConnected">Send gm</button>
    <pre v-if="error">{{ error.message }}</pre>
  </div>
</template>
```

## Provider pattern (share one client across the app)

```vue
<!-- App.vue -->
<script setup lang="ts">
import { UnoConnectProvider } from '@nostr-uno/connect-vue';
</script>

<template>
  <UnoConnectProvider :options="{ appName: 'My App', permissions: ['sign_event:1'] }">
    <RouterView />
  </UnoConnectProvider>
</template>
```

Then any descendant `useUnoConnect()` call (no args) inherits the provided client:

```vue
<script setup lang="ts">
import { useUnoConnect } from '@nostr-uno/connect-vue';
const { identity } = useUnoConnect(); // <- inherits from provider
</script>
```

## Nuxt 3 (SSR)

The package is SSR-safe — no browser APIs at module scope, all reactive state is created in `setup()`. Drop the components into any `~/components/` or `~/pages/` file:

```vue
<!-- pages/index.vue -->
<script setup lang="ts">
import { UnoConnectButton } from '@nostr-uno/connect-vue';
</script>

<template>
  <ClientOnly>
    <UnoConnectButton app-name="My Nuxt App" />
  </ClientOnly>
</template>
```

`<ClientOnly>` is recommended because the underlying `UnoConnect` core uses `localStorage` for session persistence on first paint. If you want full SSR rendering, pass a custom `storage` adapter in `useUnoConnect({ appName, storage })`.

## API

### `useUnoConnect(options?)`

| Returns | Type | Notes |
|---|---|---|
| `identity` | `Ref<ConnectedIdentity \| null>` | Reactive. Reflects the current pairing. |
| `isConnected` | `ComputedRef<boolean>` | Reactive. `identity.value !== null`. |
| `isPending` | `Ref<boolean>` | True while a connect/disconnect/sign is in flight. |
| `error` | `Ref<UnoConnectError \| null>` | The last error, or `null`. |
| `connect()` | `() => Promise<ConnectedIdentity>` | Triggers pairing. |
| `signEvent()` | `(template) => Promise<SignedNostrEvent>` | Signs via the remote signer. |
| `disconnect()` | `() => Promise<void>` | Disconnect + clear session. |
| `restoreSession()` | `() => Promise<ConnectedIdentity \| null>` | Try to revive prior session. |
| `client` | `UnoConnect` | The underlying client. Escape hatch. |

### `<UnoConnectButton>` props + events

| Prop | Type | Default | Notes |
|---|---|---|---|
| `appName` | `string` | — | Required if no `client` prop or provider. |
| `permissions` | `NostrConnectPermission[]` | `[]` | NIP-46 permission strings or `{method,kind,label}` objects. |
| `label` | `string` | `'Sign in with Uno'` | Text when not connected. |
| `accentColor` | `string` | `oklch(70% 0.18 55)` | Fallback OKLCH ring. |
| `disabled` | `boolean` | `false` | |
| `client` | `UnoConnect` | — | Use an existing client instead of constructing one. |

Events: `connect (identity)`, `disconnect ()`, `error (err)`.

Default slot receives `{ identity, isConnected }` for fully custom label rendering.

## License

MIT
