/**
 * Pre-styled connect modal — vanilla web component.
 *
 * Framework-agnostic. Theme via CSS custom properties:
 *   --uno-connect-bg, --uno-connect-fg, --uno-connect-accent
 *
 * Usage:
 * ```ts
 * import { openConnectModal } from '@nostr-uno/connect/modal';
 * const identity = await openConnectModal(uno);
 * ```
 */

import type { UnoConnect } from './client.js';
import type { ConnectedIdentity } from './types.js';
import { qrToSVG } from './qr.js';

export interface ConnectModalOptions {
  /** Custom title text. */
  title?: string;
  /** Custom subtitle / instruction text. */
  subtitle?: string;
  /** Override the default QR renderer. */
  renderQR?: (uri: string) => string;
  /** DOM target. Defaults to `document.body`. */
  target?: HTMLElement;
}

/**
 * Open the pre-styled connect modal and resolve with the connected identity.
 * Rejects if the user closes the modal before connecting.
 */
export async function openConnectModal(
  uno: UnoConnect,
  opts: ConnectModalOptions = {},
): Promise<ConnectedIdentity> {
  if (typeof document === 'undefined') {
    throw new Error('openConnectModal() requires a DOM (browser only)');
  }
  ensureRegistered();

  const target = opts.target ?? document.body;
  const el = document.createElement('uno-connect-modal') as UnoConnectModalElement;
  el.title = opts.title ?? 'Sign in with Uno';
  el.subtitle =
    opts.subtitle ??
    'Scan this QR with the Uno app, or paste a bunker:// URI from another signer.';
  el.renderQR = opts.renderQR ?? qrToSVG;

  target.appendChild(el);

  const bundle = uno.buildConnectURI();
  el.setURI(bundle.uri);

  const aborter = new AbortController();
  let resolved = false;

  return new Promise<ConnectedIdentity>((resolve, reject) => {
    el.onClose = () => {
      if (resolved) return;
      aborter.abort();
      el.remove();
      reject(new Error('Connect modal closed by user'));
    };
    el.onBunkerSubmit = async (bunkerURI: string) => {
      try {
        const id = await uno.connect({ bunkerURI, signal: aborter.signal });
        resolved = true;
        el.remove();
        resolve(id);
      } catch (err) {
        el.setError(err instanceof Error ? err.message : String(err));
      }
    };

    uno
      .connect({ signal: aborter.signal })
      .then((id) => {
        resolved = true;
        el.remove();
        resolve(id);
      })
      .catch((err) => {
        if (!resolved) el.setError(err instanceof Error ? err.message : String(err));
      });
  });
}

// ---- Web component ----

interface UnoConnectModalElement extends HTMLElement {
  title: string;
  subtitle: string;
  renderQR: (uri: string) => string;
  setURI(uri: string): void;
  setError(msg: string): void;
  onClose: () => void;
  onBunkerSubmit: (uri: string) => void;
}

let registered = false;
function ensureRegistered() {
  if (registered || typeof customElements === 'undefined') return;
  if (customElements.get('uno-connect-modal')) {
    registered = true;
    return;
  }

  class UnoConnectModal extends HTMLElement implements UnoConnectModalElement {
    title = 'Sign in with Uno';
    subtitle = '';
    renderQR: (uri: string) => string = qrToSVG;
    onClose: () => void = () => {};
    onBunkerSubmit: (uri: string) => void = () => {};

    private uri = '';
    private mode: 'qr' | 'bunker' = 'qr';
    private errorMsg = '';

    connectedCallback() {
      this.render();
    }

    setURI(uri: string): void {
      this.uri = uri;
      this.errorMsg = '';
      this.render();
    }

    setError(msg: string): void {
      this.errorMsg = msg;
      this.render();
    }

    private toggleMode = () => {
      this.mode = this.mode === 'qr' ? 'bunker' : 'qr';
      this.errorMsg = '';
      this.render();
    };

    private copyURI = async () => {
      try {
        await navigator.clipboard.writeText(this.uri);
      } catch {
        /* ignore */
      }
    };

    private submitBunker = (ev: Event) => {
      ev.preventDefault();
      const input = this.querySelector<HTMLInputElement>('input[name=bunker]');
      if (!input?.value) return;
      this.onBunkerSubmit(input.value.trim());
    };

    private close = () => {
      this.onClose();
    };

    private render() {
      const qrSVG = this.uri ? this.renderQR(this.uri) : '';
      const isQR = this.mode === 'qr';
      this.innerHTML = `
<style>
  uno-connect-modal {
    position: fixed; inset: 0; z-index: 9999;
    background: rgba(0,0,0,.6);
    display: flex; align-items: center; justify-content: center;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
  }
  uno-connect-modal .panel {
    background: var(--uno-connect-bg, #fff);
    color: var(--uno-connect-fg, #111);
    border-radius: 16px; padding: 24px; max-width: 360px; width: calc(100% - 32px);
    box-shadow: 0 24px 60px rgba(0,0,0,.3);
    display: flex; flex-direction: column; gap: 12px;
  }
  uno-connect-modal .qr { background:#fff; border-radius: 12px; padding: 12px; display:flex; justify-content:center; }
  uno-connect-modal .qr svg { width: 100%; height: auto; max-width: 280px; }
  uno-connect-modal h2 { margin: 0; font-size: 18px; }
  uno-connect-modal p { margin: 0; font-size: 14px; opacity: .75; }
  uno-connect-modal .row { display: flex; gap: 8px; }
  uno-connect-modal button, uno-connect-modal input {
    font-family: inherit; font-size: 14px;
    padding: 10px 12px; border-radius: 10px; border: 1px solid rgba(0,0,0,.12);
    background: transparent; color: inherit; cursor: pointer;
  }
  uno-connect-modal button.primary {
    background: var(--uno-connect-accent, oklch(70% 0.18 55));
    color: #fff; border: none;
  }
  uno-connect-modal .error { color: #b00; font-size: 13px; }
  uno-connect-modal .uri { font-family: ui-monospace, monospace; font-size: 11px; word-break: break-all; opacity: .6; max-height: 64px; overflow: auto; }
</style>
<div class="panel" role="dialog" aria-modal="true" aria-label="${esc(this.title)}">
  <div style="display:flex; justify-content:space-between; align-items:center;">
    <h2>${esc(this.title)}</h2>
    <button aria-label="Close" data-act="close">x</button>
  </div>
  <p>${esc(this.subtitle)}</p>
  ${
    isQR
      ? `<div class="qr">${qrSVG || '<span>Generating QR...</span>'}</div>
         <div class="uri">${esc(this.uri)}</div>
         <div class="row">
           <button data-act="copy">Copy URI</button>
           <button data-act="toggle">Paste bunker:// instead</button>
         </div>`
      : `<form data-act="bunker">
           <input type="text" name="bunker" placeholder="bunker://..." autocomplete="off" autocapitalize="off" spellcheck="false" style="width:100%;" />
           <div class="row" style="margin-top:8px;">
             <button type="submit" class="primary">Connect</button>
             <button type="button" data-act="toggle">Back to QR</button>
           </div>
         </form>`
  }
  ${this.errorMsg ? `<div class="error">${esc(this.errorMsg)}</div>` : '<p>Waiting for signer...</p>'}
</div>`;

      this.querySelector('[data-act=close]')?.addEventListener('click', this.close);
      this.querySelector('[data-act=copy]')?.addEventListener('click', this.copyURI);
      this.querySelectorAll('[data-act=toggle]').forEach((b) =>
        b.addEventListener('click', this.toggleMode),
      );
      this.querySelector('form[data-act=bunker]')?.addEventListener('submit', this.submitBunker);
    }
  }

  customElements.define('uno-connect-modal', UnoConnectModal);
  registered = true;
}

function esc(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
