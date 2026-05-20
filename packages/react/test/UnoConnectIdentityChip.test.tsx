/**
 * Tests for `<UnoConnectIdentityChip>`.
 */

import { describe, expect, it } from 'vitest';
import { act, render, screen } from '@testing-library/react';

import { UnoConnectIdentityChip } from '../src/UnoConnectIdentityChip.js';
import { UnoConnectProvider } from '../src/UnoConnectProvider.js';
import { buildStubbedClient } from './fakes.js';

describe('<UnoConnectIdentityChip>', () => {
  it('renders nothing when no identity is available', () => {
    const { container } = render(<UnoConnectIdentityChip />);
    expect(container.firstChild).toBeNull();
  });

  it('renders the identity passed as a prop', () => {
    render(
      <UnoConnectIdentityChip
        identity={{
          pubkey: 'a'.repeat(64),
          npub: 'npub1aaaaabbbbbccccc',
          name: 'Social',
          color: 'oklch(70% 0.18 55)',
        }}
      />,
    );
    const chip = screen.getByText('Social').parentElement;
    expect(chip).toHaveAttribute('data-uno-identity-chip');
    expect(chip).toHaveAttribute('data-uno-identity-color', 'oklch(70% 0.18 55)');
    expect(chip).toHaveAttribute('data-uno-identity-pubkey', 'a'.repeat(64));
  });

  it('falls back to the provider identity when no prop given', async () => {
    const stub = buildStubbedClient();
    render(
      <UnoConnectProvider appName="Test" client={stub.client} disableAutoRestore>
        <UnoConnectIdentityChip />
      </UnoConnectProvider>,
    );

    await act(async () => {
      stub.emitIdentity({
        pubkey: 'b'.repeat(64),
        npub: 'npub1fromprovider',
        name: 'Work',
        color: 'oklch(70% 0.15 250)',
      });
    });

    expect(screen.getByText('Work')).toBeInTheDocument();
    const chip = screen.getByText('Work').parentElement;
    expect(chip).toHaveAttribute('data-uno-identity-color', 'oklch(70% 0.15 250)');
  });

  it('uses a truncated npub when no name is supplied', () => {
    render(
      <UnoConnectIdentityChip
        identity={{
          pubkey: 'c'.repeat(64),
          npub: 'npub1abcdefghijklmnopqrstuvwxyz0123456789',
        }}
      />,
    );
    // truncated form starts with `npub1abcde` and ends with the last 4 chars.
    const label = screen.getByText(/^npub1abcde…\w{4}$/);
    expect(label).toBeInTheDocument();
  });

  it('renders an avatar img when avatar is provided', () => {
    render(
      <UnoConnectIdentityChip
        identity={{
          pubkey: 'd'.repeat(64),
          npub: 'npub1withavatar',
          name: 'Anon',
          color: 'oklch(70% 0.15 300)',
          avatar: 'https://example.com/avatar.png',
        }}
      />,
    );
    const img = screen.getByRole('img');
    expect(img).toHaveAttribute('src', 'https://example.com/avatar.png');
    expect(img).toHaveAttribute('alt', 'Anon');
  });

  it('renders an initial fallback when no avatar is provided', () => {
    render(
      <UnoConnectIdentityChip
        identity={{
          pubkey: 'e'.repeat(64),
          npub: 'npub1devident',
          name: 'Dev',
          color: 'oklch(70% 0.18 145)',
        }}
      />,
    );
    // Initial is the first character of the name, uppercased.
    const initial = screen.getByText('D', { selector: 'span[aria-hidden="true"]' });
    expect(initial).toBeInTheDocument();
  });

  it('hides the label when showLabel is false', () => {
    render(
      <UnoConnectIdentityChip
        showLabel={false}
        identity={{
          pubkey: 'f'.repeat(64),
          npub: 'npub1nolabel',
          name: 'Quiet',
          color: 'oklch(70% 0.15 250)',
        }}
      />,
    );
    expect(screen.queryByText('Quiet')).toBeNull();
  });

  it('honors the size prop', () => {
    render(
      <UnoConnectIdentityChip
        size={48}
        identity={{
          pubkey: 'g'.repeat(64),
          npub: 'npub1sized',
          name: 'Big',
          color: 'oklch(70% 0.18 55)',
        }}
      />,
    );
    // The outer ring span is the first child of the chip root and gets the
    // configured size as its width/height inline style.
    const chip = screen.getByText('Big').parentElement!;
    const ring = chip.querySelector('span');
    expect(ring?.style.width).toBe('48px');
    expect(ring?.style.height).toBe('48px');
  });

  it('uses default OKLCH color when identity has no color', () => {
    render(
      <UnoConnectIdentityChip
        identity={{ pubkey: 'h'.repeat(64), npub: 'npub1nocolor' }}
      />,
    );
    const chip = document.querySelector('[data-uno-identity-chip]');
    expect(chip).toHaveAttribute('data-uno-identity-color', 'oklch(70% 0.18 55)');
  });
});
