/**
 * Store tests. We use vi.mock to stub the core module so we never hit
 * the network during unit tests.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { get } from 'svelte/store';
import { makeFakeUnoConnect, sampleIdentity, type FakeUnoConnect } from '../test/fakes.js';

let fake: FakeUnoConnect;

vi.mock('@nostr-uno/connect', () => {
  return {
    UnoConnect: vi.fn((options: { onIdentityChange?: typeof fake.options.onIdentityChange }) => {
      fake.options.onIdentityChange = options.onIdentityChange;
      return fake;
    }),
    UnoConnectError: class extends Error {
      code: string;
      constructor(code: string, message: string) {
        super(message);
        this.code = code;
      }
    },
  };
});

vi.mock('@nostr-uno/connect/modal', () => ({
  openConnectModal: vi.fn(async () => {
    fake.options.onIdentityChange?.(sampleIdentity);
    return sampleIdentity;
  }),
}));

// Import the store AFTER mocks are registered.
const { createUnoConnectStore } = await import('./store.js');

describe('createUnoConnectStore', () => {
  beforeEach(() => {
    fake = makeFakeUnoConnect();
  });

  it('has initial idle state', () => {
    const store = createUnoConnectStore({ appName: 'Test' });
    const state = get(store);
    expect(state.identity).toBeNull();
    expect(state.status).toBe('idle');
    expect(state.error).toBeNull();
  });

  it('exposes the underlying client', () => {
    const store = createUnoConnectStore({ appName: 'Test' });
    expect(store.client).toBe(fake);
  });

  it('connect() updates state to connected on success', async () => {
    const store = createUnoConnectStore({ appName: 'Test' });
    const id = await store.connect();
    expect(id).toEqual(sampleIdentity);
    const state = get(store);
    expect(state.identity).toEqual(sampleIdentity);
    expect(state.status).toBe('connected');
  });

  it('disconnect() clears identity', async () => {
    const store = createUnoConnectStore({ appName: 'Test' });
    await store.connect();
    await store.disconnect();
    const state = get(store);
    expect(state.identity).toBeNull();
    expect(state.status).toBe('idle');
  });

  it('restore() returns null when no session exists', async () => {
    const store = createUnoConnectStore({ appName: 'Test' });
    const result = await store.restore();
    expect(result).toBeNull();
    expect(get(store).status).toBe('idle');
  });

  it('restore() hydrates identity when a session exists', async () => {
    fake = makeFakeUnoConnect(sampleIdentity);
    const store = createUnoConnectStore({ appName: 'Test' });
    const result = await store.restore();
    expect(result).toEqual(sampleIdentity);
    expect(get(store).identity).toEqual(sampleIdentity);
    expect(get(store).status).toBe('connected');
  });

  it('signEvent() delegates to the client', async () => {
    const store = createUnoConnectStore({ appName: 'Test' });
    const signed = await store.signEvent({ kind: 1, content: 'gm', tags: [] });
    expect(signed.kind).toBe(1);
    expect(signed.content).toBe('gm');
    expect(fake.signEvent).toHaveBeenCalledOnce();
  });

  it('connect() sets error state when modal throws', async () => {
    const modal = await import('@nostr-uno/connect/modal');
    vi.mocked(modal.openConnectModal).mockRejectedValueOnce(new Error('user cancelled'));
    const store = createUnoConnectStore({ appName: 'Test' });
    await expect(store.connect()).rejects.toThrow('user cancelled');
    const state = get(store);
    expect(state.status).toBe('error');
    expect(state.error?.message).toBe('user cancelled');
  });

  it('preserves a user-supplied onIdentityChange callback', async () => {
    const userCb = vi.fn();
    const store = createUnoConnectStore({ appName: 'Test', onIdentityChange: userCb });
    await store.connect();
    expect(userCb).toHaveBeenCalledWith(sampleIdentity);
    expect(get(store).identity).toEqual(sampleIdentity);
  });

  it('switchIdentity() disconnects then connects', async () => {
    const store = createUnoConnectStore({ appName: 'Test' });
    await store.connect();
    await store.switchIdentity();
    expect(fake.disconnect).toHaveBeenCalled();
    expect(get(store).identity).toEqual(sampleIdentity);
  });
});
