/**
 * Tests for `useUnoConnect()` + `<UnoConnectProvider>`.
 *
 * We inject a real (but network-stubbed) `UnoConnect` via the provider's
 * `client` prop so we can drive identity changes through the same
 * `addIdentityListener` channel a real pairing would use.
 */

import { describe, expect, it, vi } from 'vitest';
import { act, render, renderHook, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import type { ReactNode } from 'react';

import { UnoConnectProvider } from '../src/UnoConnectProvider.js';
import { useUnoConnect } from '../src/useUnoConnect.js';
import { buildStubbedClient, type StubbedClient } from './fakes.js';

function wrapperWith(stub: StubbedClient) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <UnoConnectProvider appName="Test App" client={stub.client} disableAutoRestore>
        {children}
      </UnoConnectProvider>
    );
  };
}

describe('useUnoConnect', () => {
  it('throws when used outside a provider', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      expect(() => renderHook(() => useUnoConnect())).toThrow(/UnoConnectProvider/);
    } finally {
      spy.mockRestore();
    }
  });

  it('exposes the underlying client and starts disconnected', () => {
    const stub = buildStubbedClient();
    const { result } = renderHook(() => useUnoConnect(), { wrapper: wrapperWith(stub) });

    expect(result.current.client).toBe(stub.client);
    expect(result.current.identity).toBeNull();
    expect(result.current.isConnected).toBe(false);
    expect(result.current.pending).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it('updates identity when the client notifies a change', async () => {
    const stub = buildStubbedClient();
    const { result } = renderHook(() => useUnoConnect(), { wrapper: wrapperWith(stub) });

    await act(async () => {
      stub.emitIdentity({
        pubkey: 'a'.repeat(64),
        npub: 'npub1socialident',
        name: 'Social',
        color: 'oklch(70% 0.18 55)',
      });
    });

    expect(result.current.identity?.name).toBe('Social');
    expect(result.current.identity?.color).toBe('oklch(70% 0.18 55)');
    expect(result.current.isConnected).toBe(true);
  });

  it('signEvent delegates to the underlying client', async () => {
    const stub = buildStubbedClient();
    const { result } = renderHook(() => useUnoConnect(), { wrapper: wrapperWith(stub) });

    await act(async () => {
      stub.emitIdentity({ pubkey: 'b'.repeat(64), npub: 'npub1signtest' });
    });

    let signed;
    await act(async () => {
      signed = await result.current.signEvent({ kind: 1, content: 'gm', tags: [] });
    });

    expect(signed).toBeDefined();
    expect(signed!.kind).toBe(1);
    expect(signed!.sig).toMatch(/^fake-sig/);
    expect(stub.spies.signEvent).toHaveBeenCalledTimes(1);
  });

  it('disconnect resets identity to null', async () => {
    const stub = buildStubbedClient();
    const { result } = renderHook(() => useUnoConnect(), { wrapper: wrapperWith(stub) });

    await act(async () => {
      stub.emitIdentity({ pubkey: 'c'.repeat(64), npub: 'npub1todisconnect' });
    });
    expect(result.current.isConnected).toBe(true);

    await act(async () => {
      await result.current.disconnect();
    });

    expect(result.current.identity).toBeNull();
    expect(result.current.isConnected).toBe(false);
  });

  it('captures errors from signEvent without unmounting', async () => {
    const stub = buildStubbedClient();
    stub.spies.signEvent.mockRejectedValueOnce(new Error('user rejected'));

    const { result } = renderHook(() => useUnoConnect(), { wrapper: wrapperWith(stub) });
    await act(async () => {
      stub.emitIdentity({ pubkey: 'd'.repeat(64), npub: 'npub1sigfail' });
    });

    await act(async () => {
      await expect(
        result.current.signEvent({ kind: 1, content: 'x', tags: [] }),
      ).rejects.toThrow('user rejected');
    });

    expect(result.current.error?.message).toBe('user rejected');
  });

  it('auto-restores session on mount when enabled', async () => {
    const stub = buildStubbedClient();
    const identity = {
      pubkey: 'e'.repeat(64),
      npub: 'npub1restored',
      name: 'Work',
      color: 'oklch(70% 0.15 250)',
    };
    stub.spies.restoreSession.mockResolvedValueOnce(identity);

    function Probe() {
      const { identity: id } = useUnoConnect();
      return <span data-testid="probe">{id?.npub ?? 'none'}</span>;
    }

    render(
      <UnoConnectProvider appName="Test" client={stub.client}>
        <Probe />
      </UnoConnectProvider>,
    );

    // Allow the restoreSession promise to flush.
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(stub.spies.restoreSession).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('probe').textContent).toBe('npub1restored');
  });

  it('forwards onIdentityChange option to the constructed client', async () => {
    // This test exercises the path where the provider constructs its own
    // client (no `client` prop) and the user's onIdentityChange still fires.
    const userHandler = vi.fn();
    const { result } = renderHook(() => useUnoConnect(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <UnoConnectProvider
          appName="Constructed Test"
          disableAutoRestore
          onIdentityChange={userHandler}
        >
          {children}
        </UnoConnectProvider>
      ),
    });

    // Use addIdentityListener — that's the same channel that fires
    // onIdentityChange (both run inside notifyIdentityChange).
    const id = { pubkey: 'f'.repeat(64), npub: 'npub1usercb' };
    await act(async () => {
      // We dispatch via the public API: this is a unit test, so we cheat
      // through the prototype's private notifier. Confined to this test.
      const internal = result.current.client as unknown as {
        notifyIdentityChange(i: typeof id): void;
      };
      internal.notifyIdentityChange(id);
    });

    expect(userHandler).toHaveBeenCalledWith(expect.objectContaining({ npub: 'npub1usercb' }));
    expect(result.current.identity?.npub).toBe('npub1usercb');
  });

  it('connect handler is stable across renders unless client changes', () => {
    const stub = buildStubbedClient();
    const { result, rerender } = renderHook(() => useUnoConnect(), {
      wrapper: wrapperWith(stub),
    });
    const firstConnect = result.current.connect;
    rerender();
    expect(result.current.connect).toBe(firstConnect);
  });

  it('disconnect on unmount best-effort closes the client', async () => {
    const stub = buildStubbedClient();
    const { unmount } = renderHook(() => useUnoConnect(), { wrapper: wrapperWith(stub) });
    unmount();
    await Promise.resolve();
    expect(stub.spies.disconnect).toHaveBeenCalled();
  });
});

describe('user interaction', () => {
  it('button click triggers signEvent', async () => {
    const stub = buildStubbedClient();
    stub.emitIdentity({ pubkey: '1'.repeat(64), npub: 'npub1click' });

    function Demo() {
      const { signEvent } = useUnoConnect();
      return (
        <button
          onClick={() => {
            void signEvent({ kind: 1, content: 'hi', tags: [] });
          }}
        >
          sign
        </button>
      );
    }

    render(
      <UnoConnectProvider appName="Test" client={stub.client} disableAutoRestore>
        <Demo />
      </UnoConnectProvider>,
    );

    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /sign/ }));

    expect(stub.spies.signEvent).toHaveBeenCalledTimes(1);
  });
});
