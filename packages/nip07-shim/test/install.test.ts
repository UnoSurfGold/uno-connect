/**
 * Tests for `installUnoNostrShim()` — install, idempotency, coexistence,
 * and uninstall.
 *
 * Each test creates a fresh `target` object (rather than touching the
 * real `globalThis.nostr`) so tests run in isolation without leaking
 * shim state.
 */

import { describe, expect, it } from 'vitest';
import { UnoConnect } from '@nostr-uno/connect';
import { installUnoNostrShim } from '../src/install.js';
import { isShim } from '../src/provider.js';
import type { Nip07Provider } from '../src/types.js';

function newTarget(): { nostr?: Nip07Provider } {
  return {};
}

const fakeExisting: Nip07Provider = {
  async getPublicKey() {
    return 'foreign-pk';
  },
  async signEvent() {
    throw new Error('foreign signEvent');
  },
};

describe('installUnoNostrShim', () => {
  it('installs on an empty target', () => {
    const target = newTarget();
    const result = installUnoNostrShim({ appName: 'app', target });
    expect(result.installed).toBe(true);
    expect(target.nostr).toBeDefined();
    expect(isShim(target.nostr)).toBe(true);
    expect(result.client).toBeInstanceOf(UnoConnect);
  });

  it('does not clobber a foreign provider by default', () => {
    const target = newTarget();
    target.nostr = fakeExisting;
    const result = installUnoNostrShim({ appName: 'app', target });
    expect(result.installed).toBe(false);
    expect(result.reason).toBe('existing_provider');
    expect(target.nostr).toBe(fakeExisting);
  });

  it('force overrides a foreign provider', () => {
    const target = newTarget();
    target.nostr = fakeExisting;
    const result = installUnoNostrShim({ appName: 'app', target, force: true });
    expect(result.installed).toBe(true);
    expect(isShim(target.nostr)).toBe(true);
    expect(target.nostr).not.toBe(fakeExisting);
  });

  it('asFallback skips when something already exists', () => {
    const target = newTarget();
    target.nostr = fakeExisting;
    const result = installUnoNostrShim({ appName: 'app', target, asFallback: true });
    expect(result.installed).toBe(false);
    expect(result.reason).toBe('existing_provider');
    expect(target.nostr).toBe(fakeExisting);
  });

  it('asFallback installs when nothing exists', () => {
    const target = newTarget();
    const result = installUnoNostrShim({ appName: 'app', target, asFallback: true });
    expect(result.installed).toBe(true);
    expect(isShim(target.nostr)).toBe(true);
  });

  it('is idempotent against re-installs of its own shim', () => {
    const target = newTarget();
    const first = installUnoNostrShim({ appName: 'app', target });
    const second = installUnoNostrShim({ appName: 'app', target });
    expect(first.installed).toBe(true);
    expect(second.installed).toBe(false);
    expect(second.reason).toBe('already_shimmed');
    expect(target.nostr).toBe(first.provider);
  });

  it('force overrides even its own shim', () => {
    const target = newTarget();
    const first = installUnoNostrShim({ appName: 'app', target });
    const second = installUnoNostrShim({ appName: 'app', target, force: true });
    expect(second.installed).toBe(true);
    expect(target.nostr).not.toBe(first.provider);
  });

  it('uninstall restores previous value', () => {
    const target = newTarget();
    target.nostr = fakeExisting;
    const result = installUnoNostrShim({ appName: 'app', target, force: true });
    expect(target.nostr).not.toBe(fakeExisting);
    result.uninstall();
    expect(target.nostr).toBe(fakeExisting);
  });

  it('uninstall deletes the slot when nothing was there before', () => {
    const target = newTarget();
    const result = installUnoNostrShim({ appName: 'app', target });
    expect(target.nostr).toBeDefined();
    result.uninstall();
    expect(target.nostr).toBeUndefined();
  });

  it('reuses a caller-supplied client', () => {
    const target = newTarget();
    const myClient = new UnoConnect({ appName: 'mine' });
    const result = installUnoNostrShim({
      appName: 'irrelevant', // ignored when `client` is set
      target,
      client: myClient,
    });
    expect(result.client).toBe(myClient);
  });

  it('returns no_global when no target is reachable', () => {
    const result = installUnoNostrShim({
      appName: 'x',
      target: null as unknown as { nostr?: Nip07Provider },
    });
    expect(result.installed).toBe(false);
    expect(result.reason).toBe('no_global');
  });

  it('installs onto globalThis by default', () => {
    // Use a fresh property dance against globalThis.
    const g = globalThis as { nostr?: Nip07Provider };
    const prior = g.nostr;
    delete g.nostr;
    try {
      const result = installUnoNostrShim({ appName: 'global-test' });
      expect(result.installed).toBe(true);
      expect(isShim(g.nostr)).toBe(true);
      result.uninstall();
      expect(g.nostr).toBeUndefined();
    } finally {
      if (prior !== undefined) g.nostr = prior;
    }
  });
});
