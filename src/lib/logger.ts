import * as Sentry from "@sentry/nextjs";

type LogMeta = Record<string, unknown>;

const REDACTED_KEYS = new Set([
  "password",
  "passwordHash",
  "token",
  "tokenHash",
  "secret",
  "authorization",
  "cookie",
]);

function redact(meta?: LogMeta): LogMeta | undefined {
  if (!meta) return undefined;
  const safe: LogMeta = {};
  for (const [key, value] of Object.entries(meta)) {
    safe[key] = REDACTED_KEYS.has(key) ? "[redacted]" : value;
  }
  return safe;
}

export const logger = {
  info(message: string, meta?: LogMeta) {
    console.log(
      JSON.stringify({
        level: "info",
        message,
        time: new Date().toISOString(),
        ...redact(meta),
      }),
    );
  },
  warn(message: string, meta?: LogMeta) {
    console.warn(
      JSON.stringify({
        level: "warn",
        message,
        time: new Date().toISOString(),
        ...redact(meta),
      }),
    );
  },
  error(message: string, error?: unknown, meta?: LogMeta) {
    const safeMeta = redact(meta);
    console.error(
      JSON.stringify({
        level: "error",
        message,
        time: new Date().toISOString(),
        error: error instanceof Error ? error.message : String(error ?? ""),
        ...safeMeta,
      }),
    );
    // Handled errors never reach Next's onRequestError, so report them here
    // (D066). A no-op until NEXT_PUBLIC_SENTRY_DSN is set.
    const context = { extra: { logMessage: message, ...safeMeta } };
    if (error instanceof Error) {
      Sentry.captureException(error, context);
    } else {
      Sentry.captureMessage(
        error ? `${message}: ${String(error)}` : message,
        { level: "error", ...context },
      );
    }
  },
};
