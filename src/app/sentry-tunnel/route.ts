// Forwards browser error reports to Sentry through our own domain (D066), so
// ad-blockers don't drop them and the CSP stays connect-src 'self'. It only
// accepts reports for this app's own DSN.
export { POST } from "@sentry/nextjs/tunnel";
