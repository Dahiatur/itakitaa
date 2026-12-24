/**
 * Pusher sends through `node-fetch` 2, which fails on Workers, so chat messages
 * would only arrive by polling. The Cloudflare build swaps in the built-in
 * fetch and AbortController (next.config.js, D100).
 */
const nativeFetch: typeof fetch = (input, init) => fetch(input, init);

export default nativeFetch;
