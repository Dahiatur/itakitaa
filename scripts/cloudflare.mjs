// Cloudflare Workers build, local preview, deploy and tests (D100).
//
//   node scripts/cloudflare.mjs build | preview | deploy | test
//
// Add `-- --env preview` to build, preview or deploy the test copy.
//
// Workers can't run Prisma's native engine, so these commands generate the
// engine-free client first. `npm run build` (Vercel) generates the native one.
// Both write to node_modules/.prisma, so the native client is put back after.
import { spawnSync } from "node:child_process";

const command = process.argv[2];
const extra = process.argv.slice(3);

const testCopy = extra.some((arg, i) => /^(--env|-e)(=preview)?$/.test(arg) && (arg.includes("=") || extra[i + 1] === "preview"));

const env = {
  ...process.env,
  DEPLOY_TARGET: "cloudflare",
  PRISMA_CLIENT_ENGINE_TYPE: "client",
  NEXT_PUBLIC_DEPLOY_ENV: testCopy ? "preview" : "production",
  // Wrangler wants a local address for the Hyperdrive binding, even to deploy.
  CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE:
    process.env.CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE ??
    process.env.DATABASE_URL ??
    "",
};

// Ctrl-C stops the running step; stay alive to put the native client back.
process.on("SIGINT", () => {});

function run(args, runEnv = env) {
  const result = spawnSync("npx", args, {
    stdio: "inherit",
    env: runEnv,
    shell: process.platform === "win32",
  });
  return result.status ?? 1;
}

const steps = {
  build: [["opennextjs-cloudflare", "build", ...extra]],
  preview: [["opennextjs-cloudflare", "preview", ...extra]],
  deploy: [
    ["opennextjs-cloudflare", "build", ...extra],
    ["opennextjs-cloudflare", "deploy", ...extra],
  ],
  test: [
    ["prisma", "generate"],
    ["vitest", "run", "tests/integration", "--no-file-parallelism", ...extra],
  ],
}[command];

if (!steps) {
  console.error("Usage: node scripts/cloudflare.mjs build | preview | deploy | test");
  process.exit(1);
}

let status = 0;
for (const step of steps) {
  status = run(step);
  if (status !== 0) break;
}

if (command !== "preview") {
  const nativeEnv = { ...process.env };
  delete nativeEnv.PRISMA_CLIENT_ENGINE_TYPE;
  const restored = run(["prisma", "generate"], nativeEnv);
  status = status || restored;
}
process.exit(status);
