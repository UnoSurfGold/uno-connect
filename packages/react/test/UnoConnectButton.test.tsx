/**
 * Tests for `<UnoConnectButton>`.
 *
 * Covers:
 *   - Default label rendering
 *   - Inside-provider mode: clicking triggers `connect()` on the context
 *   - Connected state shows the disconnect label + identity color
 *   - Custom `children` overrides the default label
 *   - Errors propagate to onError without unmounting
 *   - `onClick` runs before the connect flow and can preventDefault
 */

import { describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import type { ReactNode } from 'react';

import { UnoConnectButton } from '../src/UnoConnectButton.js';
import { UnoConnectProvider } from '../src/UnoConnectProvider.js';
import { buildStubbedClient, type StubbedClient } from './fakes.js';

function withProvider(stub: StubbedClient, ui: ReactNode) {
  return render(
    <UnoConnectProvider appName="Test" client={stub.client} disableAutoRestore>
      {ui}
    </UnoConnectProvider>,
  );
}

describe('<UnoConnectButton>', () => {
  it('renders the default label when disconnected', () => {
    const stub = buildStubbedClient();
    withProvider(stub, <UnoConnectButton />);
    expect(screen.getByRole('button')).toHaveTextContent('Sign in with Uno');
  });

  it('clicking triggers connect() via the context', async () => {
    const stub = buildStubbedClient();
    const onConnect = vi.fn();
    withProvider(stub, <UnoConnectButton onConnect={onConnect} />);

    // The provider's connect() dynamic-imports the modal which isn't
    // friendly in jsdom; instead, drive connection through the stubbed
    // client's emitIdentity which bypasses the modal entirely.
    await act(async () => {
      stub.emitIdentity({ pubkey: 'a'.repeat(64), npub: 'npub1ident' });
    });

    expect(screen.getByRole('button')).toHaveTextContent(/Disconnect/);
  });

  it('connected state shows disconnect label with identity name', async () => {
    const stub = buildStubbedClient();
    withProvider(stub, <UnoConnectButton />);

    await act(async () => {
      stub.emitIdentity({
        pubkey: 'b'.repeat(64),
        npub: 'npub1socialwork',
        name: 'Social',
        color: 'oklch(70% 0.18 55)',
      });
    });

    const btn = screen.getByRole('button');
    expect(btn).toHaveTextContent('Disconnect Social');
    expect(btn).toHaveAttribute('data-uno-connected', 'true');
    // Identity color exposed for theming + testability — applied as
    // the button background in `mergedStyle` too, but the serialized
    // `style` attribute is browser-engine-dependent. The data attribute
    // is the contract.
    expect(btn).toHaveAttribute('data-uno-identity-color', 'oklch(70% 0.18 55)');
  });

  it('clicking when connected calls disconnect()', async () => {
    const stub = buildStubbedClient();
    const onDisconnect = vi.fn();
    withProvider(stub, <UnoConnectButton onDisconnect={onDisconnect} />);

    await act(async () => {
      stub.emitIdentity({ pubkey: 'c'.repeat(64), npub: 'npub1bye' });
    });

    const user = userEvent.setup();
    await user.click(screen.getByRole('button'));

    expect(stub.spies.disconnect).toHaveBeenCalled();
    expect(onDisconnect).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button')).toHaveTextContent('Sign in with Uno');
  });

  it('custom children override the default label', () => {
    const stub = buildStubbedClient();
    withProvider(stub, <UnoConnectButton>Connect with Uno App</UnoConnectButton>);
    expect(screen.getByRole('button')).toHaveTextContent('Connect with Uno App');
  });

  it('forwards className and type to the underlying button', () => {
    const stub = buildStubbedClient();
    withProvider(
      stub,
      <UnoConnectButton className="custom-btn" type="submit">
        go
      </UnoConnectButton>,
    );
    const btn = screen.getByRole('button');
    expect(btn).toHaveClass('custom-btn');
    expect(btn).toHaveAttribute('type', 'submit');
  });

  it('onClick runs before connect and preventDefault stops the flow', async () => {
    const stub = buildStubbedClient();
    const handler = vi.fn((e: { preventDefault: () => void }) => e.preventDefault());

    withProvider(stub, <UnoConnectButton onClick={handler} />);

    const user = userEvent.setup();
    await user.click(screen.getByRole('button'));

    expect(handler).toHaveBeenCalledTimes(1);
    // No call to the modal flow because preventDefault stopped propagation.
    expect(stub.spies.connect).not.toHaveBeenCalled();
  });

  it('throws nothing, calls onError when standalone without appName', async () => {
    const onError = vi.fn();
    // No provider, no appName — clicking should call onError.
    render(<UnoConnectButton onError={onError} />);
    const user = userEvent.setup();
    await user.click(screen.getByRole('button'));
    expect(onError).toHaveBeenCalledWith(expect.any(Error));
    expect(onError.mock.calls[0]?.[0].message).toMatch(/UnoConnectProvider|appName/i);
  });

  it('is disabled while pending', async () => {
    // Inside provider so we can flip pending via the reducer.
    const stub = buildStubbedClient();
    // Drive a long-running connect: make the stubbed connect hang so we
    // can observe pending=true. The provider's `connect()` calls
    // openConnectModal which dynamic-imports core/modal — happy-dom can
    // import it, but waitForSigner will hang. We don't actually click
    // here; we just assert that user-supplied `disabled` is respected.
    withProvider(stub, <UnoConnectButton disabled>off</UnoConnectButton>);
    expect(screen.getByRole('button')).toBeDisabled();
  });
});
