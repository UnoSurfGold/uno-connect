<!--
  UnoConnectIdentityChip — render the connected identity's name + avatar
  + OKLCH color ring. Tiny, reusable in nav bars and headers.

  ```svelte
  <UnoConnectIdentityChip identity={$unoConnect.identity} />
  ```
-->
<script lang="ts">
  import type { ConnectedIdentity } from '@nostr-uno/connect';

  interface Props {
    identity: ConnectedIdentity | null;
    /** Optional click handler (e.g. open identity switcher). */
    onclick?: (event: MouseEvent) => void;
    class?: string;
  }

  let { identity, onclick, class: klass = '' }: Props = $props();

  const ringColor = $derived(identity?.color ?? 'oklch(70% 0.18 55)');
  const label = $derived(
    identity?.name ?? (identity ? `${identity.npub.slice(0, 12)}...` : ''),
  );
  // First letter of name if present, otherwise the first character after
  // the `npub1` prefix (so we don't render the literal "1" as an initial).
  const initial = $derived(
    identity?.name?.[0]?.toUpperCase() ?? identity?.npub?.slice(5, 6)?.toUpperCase() ?? '?',
  );
</script>

{#if identity}
  {#if onclick}
    <button
      type="button"
      class={`uno-chip ${klass}`}
      style={`--uno-ring:${ringColor};`}
      {onclick}
    >
      {#if identity.avatar}
        <img class="uno-chip__avatar" src={identity.avatar} alt="" />
      {:else}
        <span class="uno-chip__avatar uno-chip__avatar--initial" aria-hidden="true">{initial}</span>
      {/if}
      <span class="uno-chip__name">{label}</span>
    </button>
  {:else}
    <span class={`uno-chip ${klass}`} style={`--uno-ring:${ringColor};`}>
      {#if identity.avatar}
        <img class="uno-chip__avatar" src={identity.avatar} alt="" />
      {:else}
        <span class="uno-chip__avatar uno-chip__avatar--initial" aria-hidden="true">{initial}</span>
      {/if}
      <span class="uno-chip__name">{label}</span>
    </span>
  {/if}
{/if}

<style>
  .uno-chip {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 4px 10px 4px 4px;
    border-radius: 999px;
    background: var(--uno-connect-chip-bg, rgba(127, 127, 127, 0.12));
    color: var(--uno-connect-chip-fg, inherit);
    font: inherit;
    font-size: 14px;
    border: none;
    cursor: inherit;
  }
  button.uno-chip {
    cursor: pointer;
  }
  .uno-chip__avatar {
    width: 24px;
    height: 24px;
    border-radius: 50%;
    background: var(--uno-ring, oklch(70% 0.18 55));
    box-shadow: 0 0 0 2px var(--uno-ring, oklch(70% 0.18 55));
    object-fit: cover;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    color: #fff;
    font-weight: 700;
    font-size: 12px;
  }
  .uno-chip__name {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    max-width: 160px;
  }
</style>
