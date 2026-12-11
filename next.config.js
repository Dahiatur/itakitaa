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
  async headers() {
    return [
      {
        source: "/:path*",
        headers: buildSecurityHeaders(process.env, {
          production: isProduction,
        }),
      },
    ];
  },
};

module.exports = nextConfig;
