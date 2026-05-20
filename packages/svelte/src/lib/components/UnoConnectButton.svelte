<!--
  UnoConnectButton — drop-in "Sign in with Uno" button.

  Manages a `UnoConnect` instance internally, opens the pre-styled modal
  on click, and invokes Svelte 5 callback props for state transitions.

  ```svelte
  <UnoConnectButton
    appName="My App"
    onConnect={(id) => console.log('signed in as', id.npub)}
    onDisconnect={() => console.log('signed out')}
    onError={(err) => console.error(err)}
  />
  ```
-->
<script lang="ts">
  import { onMount } from 'svelte';
  import {
    UnoConnect,
    type ConnectedIdentity,
    type NostrConnectPermission,
  } from '@nostr-uno/connect';
  import { BROWSER } from '../internal/browser.js';

  interface Props {
    /** Human-readable name of your app, shown to the user during pairing. */
    appName: string;
    /** Your app's URL (populates pairing metadata). */
    appUrl?: string;
    /** App icon URL (populates pairing metadata). */
    appIcon?: string;
    /** Permissions to request. NIP-46 strings or Uno-extension objects. */
    permissions?: NostrConnectPermission[];
    /** Relay(s) the SDK should use to talk to the user's signer. */
    relays?: string[];
    /** Auto-restore prior session on mount. Default: true. */
    autoRestore?: boolean;
    /** Pre-built UnoConnect instance. If supplied, the props above are ignored. */
    client?: UnoConnect;
    /** Pass-through `class` for the button element. */
    class?: string;
    /** Inline style override for the button element. */
    style?: string;
    /** Fired when pairing completes successfully. */
    onConnect?: (identity: ConnectedIdentity) => void;
    /** Fired after `disconnect()` completes. */
    onDisconnect?: () => void;
    /** Fired when any internal operation throws. */
    onError?: (err: Error) => void;
    /** Default button label snippet. */
    children?: import('svelte').Snippet;
  }

  let {
    appName,
    appUrl,
    appIcon,
    permissions,
    relays,
    autoRestore = true,
    client,
    class: klass = '',
    style = '',
    onConnect,
    onDisconnect,
    onError,
    children,
  }: Props = $props();

  let uno = $state<UnoConnect | null>(null);
  let identity = $state<ConnectedIdentity | null>(null);
  let busy = $state(false);

  function emitError(err: unknown): void {
    const e = err instanceof Error ? err : new Error(String(err));
    onError?.(e);
  }

  function instantiate(): UnoConnect {
    if (client) return client;
    return new UnoConnect({
      appName,
      appUrl,
      appIcon,
      permissions,
      relays,
      onIdentityChange(next) {
        identity = next;
      },
    });
  }

  onMount(() => {
    if (!BROWSER) return;
    uno = instantiate();
    if (!autoRestore) return;
    void uno
      .restoreSession()
      .then((restored) => {
        if (restored) onConnect?.(restored);
      })
      .catch(emitError);
  });

  async function handleClick(): Promise<void> {
    if (!BROWSER || !uno || busy) return;
    busy = true;
    try {
      const { openConnectModal } = await import('@nostr-uno/connect/modal');
      const connected = await openConnectModal(uno);
      identity = connected;
      onConnect?.(connected);
    } catch (err) {
      emitError(err);
    } finally {
      busy = false;
    }
  }

  async function handleDisconnect(): Promise<void> {
    if (!uno) return;
    try {
      await uno.disconnect();
      identity = null;
      onDisconnect?.();
    } catch (err) {
      emitError(err);
    }
  }

  const ringColor = $derived(identity?.color ?? 'oklch(70% 0.18 55)');
</script>

{#if identity}
  <button
    type="button"
    class={`uno-connect-btn uno-connect-btn--connected ${klass}`}
    style={`--uno-ring:${ringColor};${style}`}
    onclick={handleDisconnect}
    aria-label="Disconnect from Uno"
  >
    <span class="uno-connect-btn__ring" aria-hidden="true"></span>
    <span class="uno-connect-btn__label">
      {identity.name ?? `${identity.npub.slice(0, 12)}...`}
    </span>
  </button>
{:else}
  <button
    type="button"
    class={`uno-connect-btn ${klass}`}
    style={style}
    onclick={handleClick}
    disabled={busy}
    aria-busy={busy}
  >
    {#if children}{@render children()}{:else}Sign in with Uno{/if}
  </button>
{/if}

<style>
  .uno-connect-btn {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    font: inherit;
    font-size: 15px;
    font-weight: 600;
    padding: 10px 18px;
    border-radius: 12px;
    border: none;
    cursor: pointer;
    background: var(--uno-connect-accent, oklch(70% 0.18 55));
    color: var(--uno-connect-accent-fg, #fff);
    transition: opacity 120ms ease;
  }
  .uno-connect-btn:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }
  .uno-connect-btn--connected {
    background: var(--uno-connect-chip-bg, rgba(255, 255, 255, 0.08));
    color: var(--uno-connect-chip-fg, inherit);
    border: 1px solid var(--uno-connect-chip-border, rgba(0, 0, 0, 0.12));
  }
  .uno-connect-btn__ring {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: var(--uno-ring, oklch(70% 0.18 55));
    box-shadow: 0 0 0 2px color-mix(in oklch, var(--uno-ring) 30%, transparent);
  }
</style>
