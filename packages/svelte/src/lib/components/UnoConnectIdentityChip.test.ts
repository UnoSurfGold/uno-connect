import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/svelte';
import { sampleIdentity } from '../../test/fakes.js';
import UnoConnectIdentityChip from './UnoConnectIdentityChip.svelte';

describe('<UnoConnectIdentityChip>', () => {
  it('renders nothing when identity is null', () => {
    const { container } = render(UnoConnectIdentityChip, { props: { identity: null } });
    expect(container.textContent?.trim()).toBe('');
  });

  it('renders name when identity has a name', () => {
    render(UnoConnectIdentityChip, { props: { identity: sampleIdentity } });
    expect(screen.getByText(sampleIdentity.name!)).toBeInTheDocument();
  });

  it('renders truncated npub when identity has no name', () => {
    const { container } = render(UnoConnectIdentityChip, {
      props: {
        identity: { pubkey: sampleIdentity.pubkey, npub: sampleIdentity.npub },
      },
    });
    expect(container.textContent).toContain('npub1supp0r5');
  });

  it('renders avatar img when avatar URL provided', () => {
    const { container } = render(UnoConnectIdentityChip, {
      props: { identity: { ...sampleIdentity, avatar: 'https://example.com/a.png' } },
    });
    const img = container.querySelector('img');
    expect(img).not.toBeNull();
    expect(img?.getAttribute('src')).toBe('https://example.com/a.png');
  });

  it('renders as a button when onclick provided, and fires it', async () => {
    const onclick = vi.fn();
    render(UnoConnectIdentityChip, { props: { identity: sampleIdentity, onclick } });
    const btn = screen.getByRole('button');
    await fireEvent.click(btn);
    expect(onclick).toHaveBeenCalledOnce();
  });

  it('renders as a span when no onclick', () => {
    render(UnoConnectIdentityChip, { props: { identity: sampleIdentity } });
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('applies identity color via inline style', () => {
    const { container } = render(UnoConnectIdentityChip, {
      props: { identity: sampleIdentity },
    });
    const chip = container.querySelector('.uno-chip');
    expect(chip?.getAttribute('style')).toContain('oklch(70% 0.18 55)');
  });
});
