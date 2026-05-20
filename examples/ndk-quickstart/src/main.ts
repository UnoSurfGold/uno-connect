// 5-minute NDK + Uno demo.
//
// What this shows:
//   1. Construct a bare NDK instance (no signer yet).
//   2. Wrap UnoConnect in UnoNDKSigner and assign to ndk.signer.
//   3. blockUntilReady() opens the Uno pairing flow.
//   4. Create + sign an NDKEvent the normal NDK way — Uno signs it
//      transparently via NIP-46.
//
// Apps with existing NDK code only need step (2) + (3); everything
// downstream (event.publish, NIP-42 AUTH, outbox model, etc.) keeps
// working unmodified.

import NDK, { NDKEvent } from '@nostr-dev-kit/ndk';
import { UnoNDKSigner } from '@nostr-uno/connect-ndk';
import type { ConnectedIdentity } from '@nostr-uno/connect';

const ndk = new NDK({
  explicitRelayUrls: ['wss://relay.damus.io', 'wss://relay.primal.net'],
});

const signer = new UnoNDKSigner({
  appName: 'NDK Quickstart',
  appUrl: window.location.origin,
  permissions: ['sign_event:1', 'nip44_encrypt', 'nip44_decrypt'],
});

ndk.signer = signer;

const $ = (id: string) => document.getElementById(id)!;
const logEl = $('log') as HTMLPreElement;
function log(msg: string): void {
  logEl.textContent = `${msg}\n\n${logEl.textContent}`;
}

function renderIdentity(identity: ConnectedIdentity | null): void {
  const wrap = $('identity');
  if (!identity) {
    wrap.hidden = true;
    ($('sign') as HTMLButtonElement).disabled = true;
    ($('disconnect') as HTMLButtonElement).disabled = true;
    return;
  }
  wrap.hidden = false;
  $('ring').style.setProperty('--ring', identity.color ?? 'oklch(70% 0.18 145)');
  $('name').textContent = identity.name
    ? `${identity.name} - ${identity.npub.slice(0, 14)}...`
    : `${identity.npub.slice(0, 20)}...`;
  ($('sign') as HTMLButtonElement).disabled = false;
  ($('disconnect') as HTMLButtonElement).disabled = false;
}

// Identity-change listener — fires on connect / disconnect / switch.
signer.onIdentityChange((identity) => {
  log(`onIdentityChange ${JSON.stringify(identity, null, 2)}`);
  renderIdentity(identity);
});

// Try to restore an existing session on boot.
signer.unoClient.restoreSession().then((id) => {
  if (id) log(`Restored session for ${id.npub}`);
  else log('No prior session — click "Sign in with Uno"');
});

$('connect').addEventListener('click', async () => {
  try {
    const user = await signer.blockUntilReady();
    log(`NDK signer ready. user.pubkey = ${user.pubkey}`);
    await ndk.connect();
    log('ndk.connect() done — relays online');
  } catch (err) {
    log(`Connect failed: ${err instanceof Error ? err.message : String(err)}`);
  }
});

$('sign').addEventListener('click', async () => {
  try {
    const event = new NDKEvent(ndk);
    event.kind = 1;
    event.content = 'gm nostr - signed by Uno via NDK';
    await event.sign(); // <-- calls signer.sign() under the hood
    log(`Signed NDK event:\n${JSON.stringify(event.rawEvent(), null, 2)}`);
    // To publish: `await event.publish();` — kept off the demo path
    // so we don't spam relays from a quickstart.
  } catch (err) {
    log(`Sign failed: ${err instanceof Error ? err.message : String(err)}`);
  }
});

$('disconnect').addEventListener('click', async () => {
  await signer.disconnect();
  log('Disconnected');
});
