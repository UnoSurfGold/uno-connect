<!--
  UnoConnectModal — standalone modal driven by a bindable `open` prop.

  For apps that want the modal without the button (e.g. open it from a
  custom CTA, a route guard, or a menu item).

  ```svelte
  <UnoConnectModal
    bind:open
    appName="My App"
    onConnect={(id) => console.log(id)}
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
    /** Bindable open state. Setting to `true` opens the modal. */
    open?: boolean;
    appName: string;
    appUrl?: string;
    appIcon?: string;
    permissions?: NostrConnectPermission[];
    relays?: string[];
    /** Pre-built UnoConnect instance. If supplied, the props above are ignored. */
    client?: UnoConnect;
    /** Optional title text. Defaults to "Sign in with Uno". */
    title?: string;
    /** Optional subtitle. */
    subtitle?: string;
    /** Fired when pairing completes successfully. */
    onConnect?: (identity: ConnectedIdentity) => void;
    /** Fired when the user dismisses the modal. */
    onClose?: () => void;
    /** Fired when any internal operation throws (other than user cancel). */
    onError?: (err: Error) => void;
  }

  let {
    open = $bindable(false),
    appName,
    appUrl,
    appIcon,
    permissions,
    relays,
    client,
    onConnect,
    onClose,
    onError,
  }: Props = $props();

  let uno = $state<UnoConnect | null>(null);
  let inflight = false;

  onMount(() => {
    if (!BROWSER) return;
    uno = client ?? new UnoConnect({ appName, appUrl, appIcon, permissions, relays });
  });

  $effect(() => {
    if (!BROWSER || !open || !uno || inflight) return;
    inflight = true;
    void (async () => {
      try {
        const { openConnectModal } = await import('@nostr-uno/connect/modal');
        const id = await openConnectModal(uno!);
        onConnect?.(id);
      } catch (err) {
        const e = err instanceof Error ? err : new Error(String(err));
        // The core modal rejects with "Connect modal closed by user" when
        // the user dismisses. Surface that as `onClose` rather than `onError`.
        if (e.message.includes('closed by user')) {
          onClose?.();
        } else {
          onError?.(e);
        }
      } finally {
        inflight = false;
        open = false;
      }
    })();
  });
</script>

<!--
  No markup of our own. The core's `openConnectModal()` appends a vanilla
  web-component (<uno-connect-modal>) to document.body — we just drive its
  lifecycle reactively.
-->
