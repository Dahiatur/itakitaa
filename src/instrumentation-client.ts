import * as Sentry from "@sentry/nextjs";
import { baseSentryOptions } from "@/lib/monitoring";

Sentry.init({
  ...baseSentryOptions(),
  // Send through our own domain so ad-blockers don't drop reports and the
  // CSP can stay connect-src 'self'. The server forwards them (see
  // sentry.server.config.ts).
  // `true` needs a Node.js server; on Cloudflare the route does it (D100).
  tunnel: process.env.DEPLOY_TARGET === "cloudflare" ? "/sentry-tunnel" : true,
  // Noise from browser extensions and flaky mobile networks, not our bugs.
  ignoreErrors: [
    "ResizeObserver loop limit exceeded",
    "ResizeObserver loop completed with undelivered notifications",
    "Non-Error promise rejection captured",
  ],
  denyUrls: [/^chrome-extension:\/\//i, /^moz-extension:\/\//i, /^safari-web-extension:\/\//i],
});

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
