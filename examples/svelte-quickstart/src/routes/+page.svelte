<script lang="ts">
  import { onMount } from 'svelte';
  import {
    UnoConnectButton,
    UnoConnectIdentityChip,
    createUnoConnectStore,
    type ConnectedIdentity,
    type SignedNostrEvent,
  } from '@nostr-uno/connect-svelte';

  const uno = createUnoConnectStore({
    appName: 'SvelteKit Quickstart',
    appUrl: typeof window !== 'undefined' ? window.location.origin : undefined,
    permissions: ['sign_event:1'],
  });

  let log = $state<string[]>([]);
  function append(line: string): void {
    log = [line, ...log];
  }

  onMount(() => {
    void uno.restore().then((id) => {
      append(id ? `Restored ${id.npub}` : 'No prior session');
    });
  });

  function handleConnect(identity: ConnectedIdentity): void {
    append(`Connected as ${identity.npub}`);
  }

  function handleDisconnect(): void {
    append('Disconnected');
  }

  function handleError(err: Error): void {
    append(`Error: ${err.message}`);
  }

  async function signNote(): Promise<void> {
    try {
      const signed: SignedNostrEvent = await uno.signEvent({
        kind: 1,
        content: 'gm nostr - signed via @nostr-uno/connect-svelte',
        tags: [],
      });
      append(`Signed: ${signed.id.slice(0, 16)}...`);
    } catch (err) {
      handleError(err instanceof Error ? err : new Error(String(err)));
    }
  }
</script>

<svelte:head>
  <title>Sign in with Uno - SvelteKit quickstart</title>
</svelte:head>

<main>
  <h1>Sign in with Uno</h1>
  <p>A 15-line demo of the <code>@nostr-uno/connect-svelte</code> adapter.</p>

  <div class="row">
    <UnoConnectButton
      appName="SvelteKit Quickstart"
      permissions={['sign_event:1']}
      onConnect={handleConnect}
      onDisconnect={handleDisconnect}
      onError={handleError}
    />
    <button onclick={signNote} disabled={!$uno.identity}>
      Sign a kind:1 note
    </button>
  </div>

  {#if $uno.identity}
    <div class="row">
      <span>You are:</span>
      <UnoConnectIdentityChip identity={$uno.identity} />
    </div>
  {/if}

  <pre>{log.join('\n') || 'Awaiting connection...'}</pre>
</main>

<style>
  main {
    max-width: 480px;
    margin: 64px auto;
    padding: 0 16px;
    font-family: -apple-system, system-ui, sans-serif;
    color: #111;
  }
  .row {
    display: flex;
    gap: 8px;
    align-items: center;
    margin: 12px 0;
  }
  pre {
    background: #f3f3f3;
    padding: 12px;
    border-radius: 8px;
    font-size: 12px;
    white-space: pre-wrap;
  }
  button {
    font-size: 14px;
    padding: 10px 14px;
    border-radius: 10px;
    background: #222;
    color: #fff;
    border: none;
    cursor: pointer;
  }
  button:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
</style>
