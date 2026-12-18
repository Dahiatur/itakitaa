const { withSentryConfig } = require("@sentry/nextjs/config");
const { buildSecurityHeaders } = require("./config/security-headers");

const isProduction = process.env.NODE_ENV === "production";

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // The recolouring route reads the SVGs from public/ at runtime (D060).
  outputFileTracingIncludes: {
    "/api/illustrations/*": ["./public/illustrations/**/*"],
  },
  // The For parents page was removed (D077): the users are university students.
  async redirects() {
    return [{ source: "/for-parents", destination: "/", permanent: true }];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: buildSecurityHeaders(process.env, {
          production: isProduction,
        }),
      },
      {
        // Email logo (D064): mail apps load it from another origin. Next uses
        // the last matching entry for a repeated key, so this wins.
        source: "/api/email/logo",
        headers: [{ key: "Cross-Origin-Resource-Policy", value: "cross-origin" }],
      },
    ];
  },
};

// Error monitoring (D072). Without NEXT_PUBLIC_SENTRY_DSN the SDK sends
// nothing. Readable stack traces need SENTRY_AUTH_TOKEN, SENTRY_ORG and
// SENTRY_PROJECT at build time; without them the build skips the upload.
module.exports = withSentryConfig(nextConfig, {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  authToken: process.env.SENTRY_AUTH_TOKEN,
  silent: !process.env.CI,
  telemetry: false,
  widenClientFileUpload: true,
  sourcemaps: {
    // Upload maps to Sentry, then remove them from the public build.
    deleteSourcemapsAfterUpload: true,
  },
});
