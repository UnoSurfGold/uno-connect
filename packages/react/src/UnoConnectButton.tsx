'use client';

/**
 * <UnoConnectButton> — drop-in "Sign in with Uno" button.
 *
 * Works in two modes:
 *
 *   1. Inside a <UnoConnectProvider> — uses the shared client + state.
 *      This is the recommended path. The button calls `connect()` from
 *      the hook, which opens the pre-styled modal and dispatches
 *      identity into React state.
 *
 *   2. Standalone — pass `appName` (and optional `appUrl`, `permissions`,
 *      `relays`) as props. The button manages its own internal
 *      `UnoConnect` lifecycle: created on first render, torn down on
 *      unmount. Use this for one-off prototypes where wrapping the
 *      whole tree in a provider feels heavyweight.
 *
 * Visual: minimal default styling (no Tailwind, no CSS-in-JS, no
 * external CSS file required). Override entirely via `className` or
 * pass `children` for custom button content.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, MouseEvent, ReactNode } from 'react';
import {
  UnoConnect,
  UnoConnectError,
  type ConnectedIdentity,
  type NostrConnectPermission,
} from '@nostr-uno/connect';

import { useUnoConnectOptional } from './internal/useUnoConnectOptional.js';

export interface UnoConnectButtonProps {
  /**
   * App name shown to the user during pairing. Required when used
   * standalone; ignored when used inside a `<UnoConnectProvider>`.
   */
  appName?: string;
  /** App URL (optional metadata). */
  appUrl?: string;
  /** Requested permissions. See `NostrConnectPermission` in core. */
  permissions?: NostrConnectPermission[];
  /** Relay(s) for the NIP-46 handshake. Defaults to `['wss://relay.nostr.uno']`. */
  relays?: string[];
  /** Called once pairing succeeds. */
  onConnect?: (identity: ConnectedIdentity) => void;
  /** Called after the user explicitly disconnects via this button. */
  onDisconnect?: () => void;
  /** Called on any failure (connect timeout, sign rejection, etc.). */
  onError?: (error: UnoConnectError | Error) => void;
  /** Custom button label. Defaults to `Sign in with Uno`. */
  children?: ReactNode;
  /** Extra class(es) merged onto the default button class. */
  className?: string;
  /** Inline style overrides. */
  style?: CSSProperties;
  /** Forwarded to the underlying `<button>`. */
  type?: 'button' | 'submit' | 'reset';
  /** Forwarded to the underlying `<button>`. */
  disabled?: boolean;
  /** Custom click handler. Called BEFORE the connect flow runs. */
  onClick?: (event: MouseEvent<HTMLButtonElement>) => void;
}

const DEFAULT_STYLE: CSSProperties = {
  // Match the Uno design language: OKLCH social-identity orange,
  // rounded corners, comfortable padding. Override via `style` /
  // `className` for full customization.
  fontFamily:
    "-apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif",
  fontSize: 16,
  fontWeight: 500,
  padding: '12px 20px',
  borderRadius: 12,
  background: 'oklch(70% 0.18 55)',
  color: '#fff',
  border: 'none',
  cursor: 'pointer',
  display: 'inline-flex',
  alignItems: 'center',
  gap: 8,
  lineHeight: 1.2,
};

/**
 * "Sign in with Uno" button. Auto-detects whether it's inside a
 * `<UnoConnectProvider>` and delegates accordingly. See module doc for
 * standalone usage.
 */
export function UnoConnectButton(props: UnoConnectButtonProps): ReactNode {
  const ctx = useUnoConnectOptional();
  const inProvider = ctx !== null;

  // Standalone mode: own a private UnoConnect instance.
  const [standaloneClient] = useState<UnoConnect | null>(() => {
    if (inProvider) return null;
    if (!props.appName) return null;
    return new UnoConnect({
      appName: props.appName,
      appUrl: props.appUrl,
      permissions: props.permissions,
      relays: props.relays,
    });
  });
  const [standaloneIdentity, setStandaloneIdentity] = useState<ConnectedIdentity | null>(null);
  const [standalonePending, setStandalonePending] = useState(false);

  // Keep the latest callback props in refs so the click handler is stable
  // but always invokes the freshest user code.
  const onConnectRef = useRef(props.onConnect);
  const onDisconnectRef = useRef(props.onDisconnect);
  const onErrorRef = useRef(props.onError);
  const onClickRef = useRef(props.onClick);
  onConnectRef.current = props.onConnect;
  onDisconnectRef.current = props.onDisconnect;
  onErrorRef.current = props.onError;
  onClickRef.current = props.onClick;

  // Standalone: subscribe to the client's identity changes.
  useEffect(() => {
    if (!standaloneClient) return;
    const off = standaloneClient.addIdentityListener((id) => setStandaloneIdentity(id));
    return off;
  }, [standaloneClient]);

  // Standalone: best-effort cleanup on unmount.
  useEffect(() => {
    return () => {
      if (!standaloneClient) return;
      void standaloneClient.disconnect().catch(() => {
        /* ignore */
      });
    };
  }, [standaloneClient]);

  const identity = inProvider ? ctx.identity : standaloneIdentity;
  const pending = inProvider ? ctx.pending : standalonePending;

  const handleClick = useCallback(
    async (event: MouseEvent<HTMLButtonElement>) => {
      onClickRef.current?.(event);
      if (event.defaultPrevented) return;

      if (identity) {
        // Already connected -> disconnect.
        try {
          if (inProvider) {
            await ctx.disconnect();
          } else if (standaloneClient) {
            await standaloneClient.disconnect();
          }
          onDisconnectRef.current?.();
        } catch (err) {
          const wrapped =
            err instanceof UnoConnectError || err instanceof Error
              ? err
              : new Error(String(err));
          onErrorRef.current?.(wrapped);
        }
        return;
      }

      // Not connected -> open modal + connect.
      try {
        let connected: ConnectedIdentity;
        if (inProvider) {
          connected = await ctx.connect();
        } else {
          if (!standaloneClient) {
            throw new Error(
              '[uno-connect] <UnoConnectButton> requires either a <UnoConnectProvider> ancestor ' +
                'or an `appName` prop for standalone mode.',
            );
          }
          setStandalonePending(true);
          const { openConnectModal } = await import('@nostr-uno/connect/modal');
          connected = await openConnectModal(standaloneClient);
          setStandalonePending(false);
        }
        onConnectRef.current?.(connected);
      } catch (err) {
        setStandalonePending(false);
        const wrapped =
          err instanceof UnoConnectError || err instanceof Error
            ? err
            : new Error(String(err));
        onErrorRef.current?.(wrapped);
      }
    },
    [ctx, identity, inProvider, standaloneClient],
  );

  const label = useMemo<ReactNode>(() => {
    if (props.children !== undefined) return props.children;
    if (pending) return 'Connecting…';
    if (identity) {
      const short = identity.npub.length > 16 ? `${identity.npub.slice(0, 14)}…` : identity.npub;
      return identity.name ? `Disconnect ${identity.name}` : `Disconnect ${short}`;
    }
    return 'Sign in with Uno';
  }, [identity, pending, props.children]);

  const mergedStyle: CSSProperties = useMemo(() => {
    // When connected, use the identity's OKLCH color as the button bg so
    // the visual stays in sync with the identity ring. Falls back to the
    // default Uno orange when the signer didn't supply a color (Uno
    // extension — graceful degradation per design system).
    const accent = identity?.color ?? DEFAULT_STYLE.background;
    return {
      ...DEFAULT_STYLE,
      background: accent,
      opacity: pending || props.disabled ? 0.6 : 1,
      cursor: pending || props.disabled ? 'not-allowed' : 'pointer',
      ...props.style,
    };
  }, [identity?.color, pending, props.disabled, props.style]);

  return (
    <button
      type={props.type ?? 'button'}
      onClick={(event) => {
        void handleClick(event);
      }}
      className={props.className}
      style={mergedStyle}
      disabled={props.disabled || pending}
      data-uno-connect-button
      data-uno-connected={identity !== null ? 'true' : 'false'}
      data-uno-identity-color={identity?.color ?? null}
    >
      {label}
    </button>
  );
}
