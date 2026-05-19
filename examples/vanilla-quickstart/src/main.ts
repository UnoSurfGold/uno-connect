// The "5-minute first event" demo.
//
// What this shows:
//   1. Construct UnoConnect with your app name and the permissions you want.
//   2. Call uno.connect() to open the modal (QR + bunker:// paste fallback).
//   3. Call uno.signEvent() to sign a note via NIP-46.
//
// No JWT, no session tokens, no auth backend. Just NIP-46.

import { UnoConnect } from '@nostr-uno/connect';
import { openConnectModal } from '@nostr-uno/connect/modal';

const uno = new UnoConnect({
  appName: 'Vanilla Quickstart',
  appUrl: window.location.origin,
  permissions: ['sign_event:1'],
  onIdentityChange(identity) {
    log(`onIdentityChange ${JSON.stringify(identity, null, 2)}`);
    renderIdentity(identity);
  },
});

const $ = (id: string) => document.getElementById(id)!;
const logEl = $('log') as HTMLPreElement;
function log(msg: string): void {
  logEl.textContent = `${msg}\n\n${logEl.textContent}`;
}

function renderIdentity(identity: { npub: string; name?: string; color?: string } | null) {
  const wrap = $('identity');
  if (!identity) {
    wrap.hidden = true;
    ($('sign') as HTMLButtonElement).disabled = true;
    ($('disconnect') as HTMLButtonElement).disabled = true;
    return;
  }
  wrap.hidden = false;
  $('ring').style.setProperty('--ring', identity.color ?? 'oklch(70% 0.18 55)');
  $('name').textContent = identity.name
    ? `${identity.name} - ${identity.npub.slice(0, 14)}...`
    : `${identity.npub.slice(0, 20)}...`;
  ($('sign') as HTMLButtonElement).disabled = false;
  ($('disconnect') as HTMLButtonElement).disabled = false;
}

// On boot, try to restore an existing session.
uno.restoreSession().then((id) => {
  if (id) log(`Restored session for ${id.npub}`);
  else log('No prior session — click "Sign in with Uno"');
});

$('connect').addEventListener('click', async () => {
  try {
    const identity = await openConnectModal(uno);
    log(`Connected as ${identity.npub}`);
  } catch (err) {
    log(`Connect failed: ${err instanceof Error ? err.message : String(err)}`);
  }
});

$('sign').addEventListener('click', async () => {
  try {
    const signed = await uno.signEvent({
      kind: 1,
      content: 'gm nostr - sent via @nostr-uno/connect',
      tags: [],
    });
    log(`Signed event:\n${JSON.stringify(signed, null, 2)}`);
  } catch (err) {
    log(`Sign failed: ${err instanceof Error ? err.message : String(err)}`);
  }
});

$('disconnect').addEventListener('click', async () => {
  await uno.disconnect();
  log('Disconnected');
});
