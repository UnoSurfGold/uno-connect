/**
 * Injection key for the shared `UnoConnect` instance.
 *
 * Use `<UnoConnectProvider>` (or a manual `provide(unoConnectKey, client)`)
 * to share a single client across a component tree; `useUnoConnect()` will
 * pick it up automatically.
 */

import type { InjectionKey } from 'vue';
import type { UnoConnect } from '@nostr-uno/connect';

/**
 * The shared injection key. Typed as `UnoConnect` so `inject(unoConnectKey)`
 * narrows correctly without casts.
 */
export const unoConnectKey: InjectionKey<UnoConnect> = Symbol('uno-connect');
