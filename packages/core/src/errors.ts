/** Typed error catalogue for @nostr-uno/connect. */

export type UnoConnectErrorCode =
  | 'connect_timeout'
  | 'connect_aborted'
  | 'sign_rejected'
  | 'sign_timeout'
  | 'not_connected'
  | 'invalid_uri'
  | 'invalid_permission'
  | 'storage_unavailable'
  | 'relay_error'
  | 'unknown';

export class UnoConnectError extends Error {
  public readonly code: UnoConnectErrorCode;
  public override readonly cause?: unknown;

  constructor(code: UnoConnectErrorCode, message: string, cause?: unknown) {
    super(message);
    this.name = 'UnoConnectError';
    this.code = code;
    this.cause = cause;
  }
}
