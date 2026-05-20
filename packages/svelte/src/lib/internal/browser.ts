/**
 * SSR safety helper. SvelteKit users may import this package from server
 * load functions, so any code that touches `window` / `document` /
 * `localStorage` must be guarded.
 */

export const BROWSER: boolean = typeof window !== 'undefined' && typeof document !== 'undefined';
