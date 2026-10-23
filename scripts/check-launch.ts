import "dotenv/config";
import {
  evaluateLaunchReadiness,
  type LaunchStatus,
} from "../src/lib/launch-readiness";

const production =
  process.env.NODE_ENV === "production" ||
  process.env.VERCEL_ENV === "production";

const result = evaluateLaunchReadiness(process.env, { production });

const marker: Record<LaunchStatus, string> = {
  pass: "PASS",
  warn: "WARN",
  fail: "FAIL",
};

console.log(
  `\nitakitaa launch check — ${production ? "production" : "development"} mode\n`,
);
console.log("Status  Check");
console.log("------  -----");
for (const check of result.checks) {
  console.log(`${marker[check.status]}    ${check.label}`);
  if (check.status !== "pass") {
    console.log(`        ${check.detail}`);
  }
}

console.log(
  `\n${result.checks.length - result.failures - result.warnings} passed, ${
    result.warnings
  } warning(s), ${result.failures} failure(s).`,
);

if (!result.ready) {
  console.error(
    "\nNot ready for production. Fix the failures above, then run this again.\n",
  );
  process.exit(1);
}

console.log(
  production
    ? "\nConfiguration is ready. Continue with the manual launch checklist in docs/LAUNCH.md.\n"
    : "\nDevelopment configuration looks fine. Re-run with production environment values before deploying.\n",
);
