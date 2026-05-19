---
title: API Reference
description: Full API surface of @nostr-uno/connect.
---

## `class UnoConnect`

```ts
new UnoConnect(options: UnoConnectOptions)
```

### Options

| Field | Type | Default | Notes |
|---|---|---|---|
| `appName` | `string` | required | Shown to the user during pairing |
| `appUrl` | `string` | - | App URL, populates metadata |
| `appIcon` | `string` | - | App icon URL |
| `permissions` | `NostrConnectPermission[]` | `[]` | Permissions to request |
| `relays` | `string[]` | `['wss://relay.nostr.uno']` | NIP-46 relays |
| `storage` | `ConnectStorage` | `localStorage` | Custom storage adapter |
| `connectTimeoutMs` | `number` | `60000` | Pairing timeout |
| `onIdentityChange` | `(id) => void` | - | Reactive hook |
| `publishNIP89` | `boolean` | `false` | **Uno extension**: auto-publish app handler |

### Methods

```ts
buildConnectURI(): ConnectURIBundle
```
Generate the `nostrconnect://` URI for QR / paste. Idempotent within an instance.

```ts
connect(opts?: { bunkerURI?: string; signal?: AbortSignal }): Promise<ConnectedIdentity>
```
Pair with the user's signer. Pass `bunkerURI` to use the `bunker://` paste flow instead.

```ts
signEvent(template: UnsignedNostrEvent): Promise<SignedNostrEvent>
```
Request a signature for an event. Throws `not_connected` if not paired.

```ts
disconnect(): Promise<void>
```
Close the relay subscription and clear local session.

```ts
restoreSession(): Promise<ConnectedIdentity | null>
```
Revive a persisted session on app boot. Pings the bunker; returns `null` if dead.

```ts
switchIdentity(): Promise<ConnectedIdentity>
```
**Uno extension.** Re-pair to swap the active identity. Today: `disconnect()` + `connect()`.

```ts
isConnected(): boolean
getPublicKey(): string | null
getConnectedIdentity(): ConnectedIdentity | null
```

## `openConnectModal(uno, opts?)`

```ts
import { openConnectModal } from '@nostr-uno/connect/modal';

const identity = await openConnectModal(uno);
```

Renders the pre-styled QR + paste modal. Returns the connected identity, or rejects if the user closes the modal.

| Option | Type | Notes |
|---|---|---|
| `title` | `string` | Modal title |
| `subtitle` | `string` | Instruction text |
| `renderQR` | `(uri) => string` | Custom QR renderer (returns SVG markup) |
| `target` | `HTMLElement` | DOM mount point (default: `body`) |

Theme via CSS custom properties on the modal element:
- `--uno-connect-bg`
- `--uno-connect-fg`
- `--uno-connect-accent`

## Permission helpers (`/permissions`)

```ts
import {
  normalizePermissions,
  permissionLabel,
  permissionsWithLabels,
} from '@nostr-uno/connect/permissions';
```

| Function | Returns |
|---|---|
| `normalizePermission(p)` | `string` (NIP-46 wire form) |
| `normalizePermissions(ps)` | `string[]` (deduped wire forms) |
| `permissionLabel(p)` | `string` (human-readable; **Uno extension**) |
| `permissionsWithLabels(ps)` | `Array<{ wire, label }>` |

## URI helpers

```ts
import {
  parseNostrConnectURI,
  parseBunkerURI,
  validateNostrConnectURI,
  validateBunkerURI,
} from '@nostr-uno/connect';
```

Pure functions for parsing / validating. `parse*` throw `UnoConnectError`; `validate*` return `null` on success or an error message on failure.

## Storage adapters

```ts
import { memoryStorage, localStorageAdapter, type ConnectStorage } from '@nostr-uno/connect';
```

Implement `ConnectStorage` to plug in Capacitor Preferences, IndexedDB, etc.:

```ts
interface ConnectStorage {
  get(key: string): string | null | Promise<string | null>;
  set(key: string, value: string): void | Promise<void>;
  remove(key: string): void | Promise<void>;
}
```

## Errors

```ts
import { UnoConnectError, type UnoConnectErrorCode } from '@nostr-uno/connect';
```

Codes: `connect_timeout` | `connect_aborted` | `sign_rejected` | `sign_timeout` | `not_connected` | `invalid_uri` | `invalid_permission` | `storage_unavailable` | `relay_error` | `unknown`.

```ts
try {
  await uno.signEvent(evt);
} catch (err) {
  if (err instanceof UnoConnectError && err.code === 'sign_rejected') {
    // user denied
  }
}
```
