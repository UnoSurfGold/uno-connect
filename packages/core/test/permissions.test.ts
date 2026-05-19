import { describe, expect, it } from 'vitest';
import {
  normalizePermission,
  normalizePermissions,
  permissionLabel,
  permissionsWithLabels,
} from '../src/permissions.js';

describe('normalizePermission', () => {
  it('accepts plain strings', () => {
    expect(normalizePermission('sign_event:1')).toBe('sign_event:1');
    expect(normalizePermission('nip44_encrypt')).toBe('nip44_encrypt');
  });

  it('builds method:kind wire form from object', () => {
    expect(normalizePermission({ method: 'sign_event', kind: 1, label: 'Post' })).toBe(
      'sign_event:1',
    );
  });

  it('handles object without kind', () => {
    expect(normalizePermission({ method: 'nip44_encrypt', label: 'Encrypt' })).toBe(
      'nip44_encrypt',
    );
  });

  it('throws on empty string', () => {
    expect(() => normalizePermission('')).toThrow();
  });

  it('throws on missing method', () => {
    expect(() => normalizePermission({ label: 'oops' } as never)).toThrow();
  });
});

describe('normalizePermissions', () => {
  it('dedupes', () => {
    expect(
      normalizePermissions([
        'sign_event:1',
        { method: 'sign_event', kind: 1, label: 'dup' },
        'nip44_encrypt',
      ]),
    ).toEqual(['sign_event:1', 'nip44_encrypt']);
  });

  it('returns [] for missing input', () => {
    expect(normalizePermissions()).toEqual([]);
    expect(normalizePermissions([])).toEqual([]);
  });
});

describe('permissionLabel', () => {
  it('returns caller label when supplied', () => {
    expect(permissionLabel({ method: 'sign_event', kind: 1, label: 'My custom' })).toBe(
      'My custom',
    );
  });

  it('falls back to built-in kind labels for sign_event', () => {
    expect(permissionLabel('sign_event:1')).toBe('Post text notes as you');
    expect(permissionLabel('sign_event:7')).toBe('React to posts as you');
  });

  it('produces a generic label for unknown kinds', () => {
    expect(permissionLabel('sign_event:42')).toBe('Sign kind:42 events as you');
  });

  it('falls back to method-only label', () => {
    expect(permissionLabel('nip44_encrypt')).toBe('Encrypt messages as you');
  });

  it('echoes wire form for fully unknown permissions', () => {
    expect(permissionLabel('custom_thing:42')).toBe('custom_thing:42');
  });
});

describe('permissionsWithLabels', () => {
  it('pairs wire form with label', () => {
    const out = permissionsWithLabels([
      'sign_event:1',
      { method: 'nip44_encrypt', label: 'DMs' },
    ]);
    expect(out).toEqual([
      { wire: 'sign_event:1', label: 'Post text notes as you' },
      { wire: 'nip44_encrypt', label: 'DMs' },
    ]);
  });

  it('returns [] for missing input', () => {
    expect(permissionsWithLabels()).toEqual([]);
  });
});
