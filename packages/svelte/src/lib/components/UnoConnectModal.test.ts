import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, waitFor } from '@testing-library/svelte';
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

const UnoConnectModal = (await import('./UnoConnectModal.svelte')).default;

describe('<UnoConnectModal>', () => {
  beforeEach(() => {
    fake = makeFakeUnoConnect();
  });

  it('does not open the core modal when `open` is false', async () => {
    render(UnoConnectModal, { props: { appName: 'Test App', open: false } });
    const modal = await import('@nostr-uno/connect/modal');
    await new Promise((r) => setTimeout(r, 10));
    expect(modal.openConnectModal).not.toHaveBeenCalled();
  });

  it('opens the core modal and calls onConnect when open=true', async () => {
    const onConnect = vi.fn();
    render(UnoConnectModal, {
      props: { appName: 'Test App', open: true, onConnect },
    });

    await waitFor(() => expect(onConnect).toHaveBeenCalledOnce());
    expect(onConnect).toHaveBeenCalledWith(sampleIdentity);
  });

  it('calls onClose (not onError) when the modal is dismissed by the user', async () => {
    const modal = await import('@nostr-uno/connect/modal');
    vi.mocked(modal.openConnectModal).mockRejectedValueOnce(
      new Error('Connect modal closed by user'),
    );
    const onClose = vi.fn();
    const onError = vi.fn();

    render(UnoConnectModal, {
      props: { appName: 'Test App', open: true, onClose, onError },
    });

    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(onError).not.toHaveBeenCalled();
  });

  it('forwards non-cancel errors to onError', async () => {
    const modal = await import('@nostr-uno/connect/modal');
    vi.mocked(modal.openConnectModal).mockRejectedValueOnce(new Error('relay timeout'));
    const onError = vi.fn();

    render(UnoConnectModal, {
      props: { appName: 'Test App', open: true, onError },
    });

    await waitFor(() => expect(onError).toHaveBeenCalledOnce());
    expect(onError.mock.calls[0][0].message).toBe('relay timeout');
  });
});
