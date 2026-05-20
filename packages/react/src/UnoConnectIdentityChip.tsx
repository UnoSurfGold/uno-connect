'use client';

/**
 * <UnoConnectIdentityChip> — visual display of the connected identity.
 *
 * Renders the identity's avatar (or a colored initial fallback) inside
 * an OKLCH-colored ring, alongside the identity's name (or a truncated
 * npub when no name was supplied — Uno extension gracefully degrades).
 *
 * Matches the Svelte adapter's B1-004 component visually so apps that
 * use both look identical.
 */

import { useMemo } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import type { ConnectedIdentity } from '@nostr-uno/connect';

import { useUnoConnectOptional } from './internal/useUnoConnectOptional.js';

export interface UnoConnectIdentityChipProps {
  /**
   * Identity to render. If omitted, the chip reads the identity from the
   * nearest `<UnoConnectProvider>`. If neither is available, the chip
   * renders nothing (returns `null`).
   */
  identity?: ConnectedIdentity | null;
  /** Ring + avatar pixel size. Default: 28. */
  size?: number;
  /** Show the name / npub text next to the ring. Default: `true`. */
  showLabel?: boolean;
  /** Extra class(es) merged onto the root span. */
  className?: string;
  /** Inline style overrides on the root span. */
  style?: CSSProperties;
}

const DEFAULT_COLOR = 'oklch(70% 0.18 55)'; // Uno social orange.

function truncateNpub(npub: string): string {
  if (npub.length <= 16) return npub;
  return `${npub.slice(0, 10)}…${npub.slice(-4)}`;
}

function initial(identity: ConnectedIdentity): string {
  if (identity.name) return identity.name.charAt(0).toUpperCase();
  // Strip 'npub1' prefix for a more distinctive initial.
  const tail = identity.npub.replace(/^npub1/, '');
  return (tail.charAt(0) || '?').toUpperCase();
}

/**
 * Identity chip: ring + avatar + label. Visual parity with the Svelte
 * adapter's chip — both pull the same OKLCH color from the identity.
 */
export function UnoConnectIdentityChip(props: UnoConnectIdentityChipProps): ReactNode {
  const ctx = useUnoConnectOptional();
  const identity = props.identity !== undefined ? props.identity : (ctx?.identity ?? null);
  const size = props.size ?? 28;
  const showLabel = props.showLabel ?? true;

  const labelText = useMemo(() => {
    if (!identity) return '';
    if (identity.name) return identity.name;
    return truncateNpub(identity.npub);
  }, [identity]);

  if (!identity) return null;

  const ringColor = identity.color ?? DEFAULT_COLOR;
  const ringStyle: CSSProperties = {
    display: 'inline-block',
    width: size,
    height: size,
    borderRadius: '50%',
    // 2px ring of identity color around a 2px white gap.
    padding: 2,
    background: ringColor,
    boxSizing: 'border-box',
    flexShrink: 0,
  };
  const innerStyle: CSSProperties = {
    width: '100%',
    height: '100%',
    borderRadius: '50%',
    background: '#fff',
    padding: 1,
    boxSizing: 'border-box',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  };
  const avatarStyle: CSSProperties = {
    width: '100%',
    height: '100%',
    borderRadius: '50%',
    objectFit: 'cover',
    display: 'block',
  };
  const initialStyle: CSSProperties = {
    width: '100%',
    height: '100%',
    borderRadius: '50%',
    background: ringColor,
    color: '#fff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontWeight: 600,
    fontSize: Math.max(10, Math.round(size * 0.45)),
    fontFamily:
      "-apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif",
    lineHeight: 1,
  };
  const rootStyle: CSSProperties = {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 8,
    fontFamily:
      "-apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif",
    fontSize: 14,
    color: 'inherit',
    ...props.style,
  };

  return (
    <span
      className={props.className}
      style={rootStyle}
      data-uno-identity-chip
      data-uno-identity-color={ringColor}
      data-uno-identity-pubkey={identity.pubkey}
    >
      <span style={ringStyle}>
        <span style={innerStyle}>
          {identity.avatar ? (
            <img
              src={identity.avatar}
              alt={identity.name ?? truncateNpub(identity.npub)}
              style={avatarStyle}
              draggable={false}
            />
          ) : (
            <span style={initialStyle} aria-hidden="true">
              {initial(identity)}
            </span>
          )}
        </span>
      </span>
      {showLabel ? <span data-uno-identity-label>{labelText}</span> : null}
    </span>
  );
}
