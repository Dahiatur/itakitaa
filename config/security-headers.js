/**
 * Security headers shared by `next.config.js` and the unit tests.
 *
 * Kept as plain CommonJS because `next.config.js` loads it before the
 * TypeScript build exists. `security-headers.d.ts` gives it types.
 */

function normalizeOrigin(value) {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    return url.origin;
  } catch {
    return null;
  }
}

/**
 * A conservative CSP that still works with Next.js 14 on Vercel.
 *
 * - `'unsafe-inline'` for scripts is required because the App Router emits an
 *   inline bootstrap script and this app deliberately does not use nonces.
 *   External script origins are still blocked.
 * - `'unsafe-eval'` is added in development only (webpack HMR).
 * - Pusher needs both HTTPS (sockjs fallback) and WSS (websocket transport).
 * - R2 media is the only cross-origin asset allowed, and only the configured
 *   public bucket origin, not the whole internet.
 */
function buildContentSecurityPolicy(env, options) {
  const environment = env || {};
  const production = Boolean(options && options.production);

  const r2Origin = normalizeOrigin(environment.R2_PUBLIC_BASE_URL);
  const r2AccountId = (environment.R2_ACCOUNT_ID || "").trim();
  const r2UploadOrigin = /^[a-z0-9]+$/i.test(r2AccountId)
    ? `https://${r2AccountId}.r2.cloudflarestorage.com`
    : null;

  const script = ["'self'", "'unsafe-inline'"];
  if (!production) script.push("'unsafe-eval'");

  const connect = [
    "'self'",
    "https://*.pusher.com",
    "wss://*.pusher.com",
  ];
  if (r2UploadOrigin) connect.push(r2UploadOrigin);
  if (!production) {
    connect.push(
      "ws://localhost:3000",
      "ws://127.0.0.1:3000",
      "http://localhost:3000",
      "http://127.0.0.1:3000",
    );
  }

  const img = ["'self'", "data:", "blob:"];
  const media = ["'self'", "blob:"];
  if (r2Origin) {
    img.push(r2Origin);
    media.push(r2Origin);
  }

  const directives = [
    "default-src 'self'",
    `script-src ${script.join(" ")}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src ${img.join(" ")}`,
    `media-src ${media.join(" ")}`,
    "font-src 'self' data:",
    `connect-src ${connect.join(" ")}`,
    "frame-src 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "manifest-src 'self'",
  ];

  if (production) directives.push("upgrade-insecure-requests");

  return directives.join("; ");
}

function buildSecurityHeaders(env, options) {
  const environment = env || {};
  const production = Boolean(options && options.production);

  const headers = [
    {
      key: "Content-Security-Policy",
      value: buildContentSecurityPolicy(environment, { production }),
    },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "X-DNS-Prefetch-Control", value: "off" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    {
      key: "Permissions-Policy",
      value:
        "camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()",
    },
    { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
    { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
    { key: "Origin-Agent-Cluster", value: "?1" },
    { key: "X-Permitted-Cross-Domain-Policies", value: "none" },
  ];

  if (production) {
    headers.push({
      key: "Strict-Transport-Security",
      value: "max-age=31536000; includeSubDomains",
    });
  }

  return headers;
}

module.exports = { buildContentSecurityPolicy, buildSecurityHeaders };
