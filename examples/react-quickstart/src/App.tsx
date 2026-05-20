// The "5-minute first event" demo, React edition.
//
// What this shows:
//   1. Wrap your app in <UnoConnectProvider> with the permissions you need.
//   2. Drop in <UnoConnectButton> wherever you want a sign-in CTA.
//   3. Use useUnoConnect() to call signEvent() / disconnect() and read identity.
//
// No JWT, no session tokens, no auth backend. Just NIP-46.

import { useState } from 'react';
import {
  UnoConnectButton,
  UnoConnectIdentityChip,
  UnoConnectProvider,
  useUnoConnect,
  type SignedNostrEvent,
} from '@nostr-uno/connect-react';

export function App() {
  return (
    <UnoConnectProvider
      appName="React Quickstart"
      appUrl={typeof window !== 'undefined' ? window.location.origin : undefined}
      permissions={['sign_event:1']}
    >
      <main>
        <h1>Sign in with Uno</h1>
        <p>
          A 30-line React demo of the <code>@nostr-uno/connect-react</code> adapter.
        </p>
        <Demo />
      </main>
    </UnoConnectProvider>
  );
}

function Demo() {
  const { identity, signEvent, isConnected, error, pending } = useUnoConnect();
  const [signed, setSigned] = useState<SignedNostrEvent | null>(null);
  const [signError, setSignError] = useState<string | null>(null);

  async function handleSign() {
    setSignError(null);
    try {
      const evt = await signEvent({
        kind: 1,
        content: 'gm nostr - sent via @nostr-uno/connect-react',
        tags: [],
      });
      setSigned(evt);
    } catch (err) {
      setSignError(err instanceof Error ? err.message : String(err));
    }
  }

  return (
    <>
      <div className="row">
        <UnoConnectButton />
        <button
          onClick={() => {
            void handleSign();
          }}
          disabled={!isConnected || pending}
        >
          Sign a kind:1 note
        </button>
      </div>

      {identity ? (
        <div className="row">
          <UnoConnectIdentityChip />
        </div>
      ) : null}

      {error ? <p style={{ color: 'crimson' }}>connect error: {error.message}</p> : null}
      {signError ? <p style={{ color: 'crimson' }}>sign error: {signError}</p> : null}

      {signed ? (
        <>
          <h3>Signed event</h3>
          <pre>{JSON.stringify(signed, null, 2)}</pre>
        </>
      ) : (
        <p>
          {isConnected
            ? 'Click "Sign a kind:1 note" to sign your first event.'
            : 'Click "Sign in with Uno" to pair via QR or bunker URI.'}
        </p>
      )}
    </>
  );
}
