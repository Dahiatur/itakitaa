/**
 * Error-monitoring settings shared by the browser, server and edge Sentry
 * setups (D072). Everything is off until NEXT_PUBLIC_SENTRY_DSN is set, so
 * local dev, CI and tests send nothing.
 *
 * Privacy: no IP addresses, cookies or request bodies (sendDefaultPii off),
 * no session replay, and no performance tracing (keeps the free quota for
 * errors).
 */
import type { ErrorEvent, EventHint } from "@sentry/nextjs";

export function getSentryDsn(): string | undefined {
  const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN?.trim();
  return dsn ? dsn : undefined;
}

/** "production", "preview" or "development", so alerts can ignore previews. */
export function getMonitoringEnvironment(): string {
  return (
    process.env.NEXT_PUBLIC_VERCEL_ENV ||
    process.env.VERCEL_ENV ||
    process.env.NEXT_PUBLIC_DEPLOY_ENV ||
    process.env.NODE_ENV ||
    "development"
  );
}

const EMAIL_PATTERN = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
// Bangladeshi mobile numbers (bKash, WhatsApp): 01XXXXXXXXX or +8801XXXXXXXXX.
const PHONE_PATTERN = /(?:\+?880|0)1[3-9]\d{8}/g;

export function scrubText(value: string): string {
  return value
    .replace(EMAIL_PATTERN, "[email]")
    .replace(PHONE_PATTERN, "[phone]");
}

/**
 * Last stop before an event leaves the app: strip emails and phone numbers
 * from messages and exception text, and drop any user fields beyond the id.
 */
export function scrubEvent(event: ErrorEvent, _hint?: EventHint): ErrorEvent {
  if (event.message) event.message = scrubText(event.message);
  for (const exception of event.exception?.values ?? []) {
    if (exception.value) exception.value = scrubText(exception.value);
  }
  if (event.user) {
    event.user = event.user.id ? { id: event.user.id } : undefined;
  }
  if (event.request) {
    delete event.request.cookies;
    delete event.request.data;
    if (event.request.query_string) delete event.request.query_string;
    if (event.request.url) event.request.url = event.request.url.split("?")[0];
  }
  return event;
}

export function baseSentryOptions() {
  return {
    dsn: getSentryDsn(),
    enabled: Boolean(getSentryDsn()),
    environment: getMonitoringEnvironment(),
    sendDefaultPii: false,
    tracesSampleRate: 0,
    beforeSend: scrubEvent,
  };
}
