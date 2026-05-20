/**
 * UnoConnectButton tests. We mock @nostr-uno/connect and @nostr-uno/connect/modal
 * so the button can be exercised without any relay traffic.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/svelte';
import {
  makeFakeUnoConnect,
  sampleIdentity,
  type FakeUnoConnect,
} from '../../test/fakes.js';

let fake: FakeUnoConnect;

vi.mock('@nostr-uno/connect', () => ({
  UnoConnect: vi.fn((options: { onIdentityChange?: typeof fake.options.onIdentityChange }) => {
    fake.options.onIdentityChange = options.onIdentityChange;
    return fake;
  }),
  UnoConnectError: class extends Error {},
}));

vi.mock('@nostr-uno/connect/modal', () => ({
  openConnectModal: vi.fn(async () => {
    fake.options.onIdentityChange?.(sampleIdentity);
    return sampleIdentity;
  }),
}));

const UnoConnectButton = (await import('./UnoConnectButton.svelte')).default;

describe('<UnoConnectButton>', () => {
  beforeEach(() => {
    fake = makeFakeUnoConnect();
  });

  it('renders default "Sign in with Uno" label', () => {
    render(UnoConnectButton, { props: { appName: 'Test App' } });
    expect(screen.getByRole('button')).toHaveTextContent('Sign in with Uno');
  });

  it('clicking the button opens the modal and invokes onConnect', async () => {
    const onConnect = vi.fn();
    render(UnoConnectButton, { props: { appName: 'Test App', onConnect } });

    await fireEvent.click(screen.getByRole('button'));

    await waitFor(() => expect(onConnect).toHaveBeenCalledOnce());
    expect(onConnect).toHaveBeenCalledWith(sampleIdentity);
  });

  it('switches to connected chip after connecting', async () => {
    render(UnoConnectButton, { props: { appName: 'Test App' } });
    await fireEvent.click(screen.getByRole('button'));
    await waitFor(() => {
      expect(screen.getByRole('button')).toHaveTextContent(sampleIdentity.name!);
    });
  });

  it('clicking the connected chip disconnects and invokes onDisconnect', async () => {
    const onDisconnect = vi.fn();
    render(UnoConnectButton, { props: { appName: 'Test App', onDisconnect } });

    await fireEvent.click(screen.getByRole('button'));
    await waitFor(() => expect(screen.getByRole('button')).toHaveTextContent(sampleIdentity.name!));

    await fireEvent.click(screen.getByRole('button'));
    await waitFor(() => expect(onDisconnect).toHaveBeenCalledOnce());
  });

  it('auto-restores prior session when autoRestore=true', async () => {
    fake = makeFakeUnoConnect(sampleIdentity);
    const onConnect = vi.fn();
    render(UnoConnectButton, {
      props: { appName: 'Test App', autoRestore: true, onConnect },
    });

    await waitFor(() => expect(onConnect).toHaveBeenCalledWith(sampleIdentity));
  });

  it('invokes onError when modal rejects with a non-cancel reason', async () => {
    const modal = await import('@nostr-uno/connect/modal');
    vi.mocked(modal.openConnectModal).mockRejectedValueOnce(new Error('relay unreachable'));
    const onError = vi.fn();
    render(UnoConnectButton, { props: { appName: 'Test App', onError } });

    await fireEvent.click(screen.getByRole('button'));
    await waitFor(() => expect(onError).toHaveBeenCalledOnce());
    expect(onError.mock.calls[0][0].message).toBe('relay unreachable');
  });

  it('does not auto-restore when autoRestore=false', async () => {
    fake = makeFakeUnoConnect(sampleIdentity);
    const onConnect = vi.fn();
    render(UnoConnectButton, {
      props: { appName: 'Test App', autoRestore: false, onConnect },
    });
    // Allow microtasks to flush.
    await new Promise((r) => setTimeout(r, 30));
    expect(onConnect).not.toHaveBeenCalled();
    expect(fake.restoreSession).not.toHaveBeenCalled();
  });
});
