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
  // The For parents page was removed (D076): the users are university students.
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

module.exports = nextConfig;
