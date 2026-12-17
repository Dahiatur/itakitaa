// Edge runtime (src/proxy.ts) error monitoring. Loaded by src/instrumentation.ts.
import * as Sentry from "@sentry/nextjs";
import { baseSentryOptions } from "./src/lib/monitoring";

Sentry.init(baseSentryOptions());
