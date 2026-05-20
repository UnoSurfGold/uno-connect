<script setup lang="ts">
import { ref } from 'vue';
import {
  UnoConnectButton,
  UnoConnectIdentityChip,
  useUnoConnect,
} from '@nostr-uno/connect-vue';

const { identity, isConnected, signEvent, error } = useUnoConnect({
  appName: 'Vue Quickstart',
  appUrl: typeof window !== 'undefined' ? window.location.origin : undefined,
  permissions: ['sign_event:1'],
});

const lastSigned = ref<unknown>(null);

async function sendGm(): Promise<void> {
  try {
    const signed = await signEvent({
      kind: 1,
      content: 'gm nostr — sent via @nostr-uno/connect-vue',
      tags: [],
    });
    lastSigned.value = signed;
  } catch (err) {
    console.error(err);
  }
}
</script>

<template>
  <main>
    <h1>Uno Connect — Vue Quickstart</h1>
    <p>The "5-minute first event" demo, ported to Vue 3.</p>

    <section>
      <UnoConnectButton app-name="Vue Quickstart" :permissions="['sign_event:1']" />
    </section>

    <section v-if="isConnected">
      <UnoConnectIdentityChip />
      <p>Connected as <code>{{ identity?.npub }}</code></p>
      <button @click="sendGm">Send "gm" note (kind 1)</button>
    </section>

    <section v-if="error">
      <pre>{{ error.code }}: {{ error.message }}</pre>
    </section>

    <section v-if="lastSigned">
      <h2>Last signed event</h2>
      <pre>{{ JSON.stringify(lastSigned, null, 2) }}</pre>
    </section>
  </main>
</template>
