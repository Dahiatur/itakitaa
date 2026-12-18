// Server (Node.js) error monitoring. Loaded by src/instrumentation.ts.
import * as Sentry from "@sentry/nextjs";
import { baseSentryOptions } from "./src/lib/monitoring";

Sentry.init({
  ...baseSentryOptions(),
  // Answers the browser's tunnelled reports and forwards them to Sentry,
  // only for this app's own DSN.
  integrations: [Sentry.serveTunnelIntegration()],
});
