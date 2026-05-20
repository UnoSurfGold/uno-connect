// SDK requires browser APIs (window.crypto, localStorage, custom elements).
// Disable SSR so we never even try to evaluate it on the server.
export const ssr = false;
export const prerender = false;
