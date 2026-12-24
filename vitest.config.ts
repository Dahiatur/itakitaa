import path from "path";
import { defineConfig } from "vitest/config";

// Set by `npm run test:integration:workers`: run on the Cloudflare driver (D100).
const workersDriver = process.env.DEPLOY_TARGET === "cloudflare";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    reporters: "default",
    // Integration tests use the remote Supabase pooler; allow for latency.
    testTimeout: 60_000,
    hookTimeout: 120_000,
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      ...(workersDriver && {
        "@prisma/client": path.resolve(__dirname, "./tests/support/adapter-prisma-client.ts"),
      }),
    },
  },
});
