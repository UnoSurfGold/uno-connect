import { describe, expect, it } from 'vitest';
import {
  parseBunkerURI,
  parseNostrConnectURI,
  validateBunkerURI,
  validateNostrConnectURI,
} from '../src/uri.js';
import { UnoConnectError } from '../src/errors.js';

const HEX = 'a'.repeat(64);

describe('parseNostrConnectURI', () => {
  it('parses a minimal URI', () => {
    const uri = `nostrconnect://${HEX}?relay=wss%3A%2F%2Frelay.nostr.uno`;
    const parsed = parseNostrConnectURI(uri);
    expect(parsed.clientPubkey).toBe(HEX);
    expect(parsed.relays).toEqual(['wss://relay.nostr.uno']);
  });

  it('parses metadata and permissions', () => {
    const uri =
      `nostrconnect://${HEX}` +
      '?relay=wss%3A%2F%2Frelay.nostr.uno' +
      '&secret=abc123' +
      '&perms=sign_event%3A1%2Csign_event%3A7%2Cnip44_encrypt' +
      '&name=My%20App' +
      '&url=https%3A%2F%2Fmy.app' +
      '&image=https%3A%2F%2Fmy.app%2Ficon.png';
    const parsed = parseNostrConnectURI(uri);
    expect(parsed.secret).toBe('abc123');
    expect(parsed.permissions).toEqual(['sign_event:1', 'sign_event:7', 'nip44_encrypt']);
    expect(parsed.metadata).toEqual({
      name: 'My App',
      url: 'https://my.app',
      image: 'https://my.app/icon.png',
    });
  });

  it('accepts multiple relays', () => {
    const uri = `nostrconnect://${HEX}?relay=wss%3A%2F%2Fa&relay=wss%3A%2F%2Fb`;
    expect(parseNostrConnectURI(uri).relays).toEqual(['wss://a', 'wss://b']);
  });

  it('rejects wrong scheme', () => {
    expect(() => parseNostrConnectURI('bunker://x')).toThrow(UnoConnectError);
  });

  it('rejects non-hex client pubkey', () => {
    expect(() =>
      parseNostrConnectURI(`nostrconnect://npub1foo?relay=wss%3A%2F%2Fr`),
    ).toThrow(UnoConnectError);
  });

  it('rejects missing relay', () => {
    expect(() => parseNostrConnectURI(`nostrconnect://${HEX}`)).toThrow(UnoConnectError);
  });

  it('rejects non-wss relay', () => {
    expect(() =>
      parseNostrConnectURI(`nostrconnect://${HEX}?relay=https%3A%2F%2Fbad`),
    ).toThrow(UnoConnectError);
  });

  it('validateNostrConnectURI returns null on success', () => {
    expect(
      validateNostrConnectURI(`nostrconnect://${HEX}?relay=wss%3A%2F%2Fr`),
    ).toBeNull();
  });

  it('validateNostrConnectURI returns string on failure', () => {
    expect(validateNostrConnectURI('garbage')).toContain('nostrconnect');
  });
});

describe('parseBunkerURI', () => {
  it('parses a bunker URI', () => {
    const uri = `bunker://${HEX}?relay=wss%3A%2F%2Frelay.nostr.uno&secret=s1`;
    const parsed = parseBunkerURI(uri);
    expect(parsed.remote).toBe(HEX);
    expect(parsed.relays).toEqual(['wss://relay.nostr.uno']);
    expect(parsed.secret).toBe('s1');
  });

  it('rejects wrong scheme', () => {
    expect(() => parseBunkerURI(`nostrconnect://${HEX}?relay=wss%3A%2F%2Fr`)).toThrow(
      UnoConnectError,
    );
  });

  it('validateBunkerURI returns null on success', () => {
    expect(validateBunkerURI(`bunker://${HEX}?relay=wss%3A%2F%2Fr`)).toBeNull();
  });

  it('validateBunkerURI returns string on failure', () => {
    expect(validateBunkerURI('nope')).toContain('bunker');
  });
});
