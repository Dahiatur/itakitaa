/**
 * Production go-live checklist. Infrastructure cannot be provisioned from here,
 * so this module turns the required configuration into explicit pass/warn/fail
 * checks. It never prints or returns secret values.
 *
 * Run `npm run check:launch` before the first production deploy and after any
 * environment change.
 */

export type LaunchEnv = Record<string, string | undefined>;

export type LaunchStatus = "pass" | "warn" | "fail";

export type LaunchCheck = {
  id: string;
  label: string;
  status: LaunchStatus;
  detail: string;
};

export type LaunchReadiness = {
  production: boolean;
  ready: boolean;
  checks: LaunchCheck[];
  failures: number;
  warnings: number;
};

function value(env: LaunchEnv, key: string): string {
  return env[key]?.trim() ?? "";
}

function isHttps(url: string): boolean {
  return /^https:\/\/[^\s]+$/i.test(url);
}

function looksLikeEmail(address: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address);
}

export function evaluateLaunchReadiness(
  env: LaunchEnv,
  options: { production?: boolean } = {},
): LaunchReadiness {
  const production = Boolean(options.production);
  const checks: LaunchCheck[] = [];

  /** Missing required config fails in production and warns locally. */
  function required(
    id: string,
    label: string,
    ok: boolean,
    detail: string,
  ): void {
    checks.push({
      id,
      label,
      status: ok ? "pass" : production ? "fail" : "warn",
      detail: ok ? "Configured." : detail,
    });
  }

  /** Missing recommended config always warns. */
  function recommended(
    id: string,
    label: string,
    ok: boolean,
    detail: string,
  ): void {
    checks.push({
      id,
      label,
      status: ok ? "pass" : "warn",
      detail: ok ? "Configured." : detail,
    });
  }

  const appUrl = value(env, "NEXT_PUBLIC_APP_URL");
  const authUrl = value(env, "NEXTAUTH_URL");
  const emailProvider = value(env, "EMAIL_PROVIDER").toLowerCase();
  const emailFrom = value(env, "EMAIL_FROM");
  // EMAIL_FROM may be `itakitaa <hello@itakitaa.com>`; check the address itself.
  const emailFromAddress =
    emailFrom.match(/[^\s<>"]+@[^\s<>"]+\.[^\s<>"]+/)?.[0] ?? "";
  const storageDriver = value(env, "STORAGE_DRIVER").toLowerCase();
  const paymentProvider = value(env, "PAYMENT_PROVIDER").toLowerCase();

  required(
    "app-url",
    "Public app URL is HTTPS",
    isHttps(appUrl),
    "Set NEXT_PUBLIC_APP_URL to the public https origin, for example https://itakitaa.com.",
  );

  recommended(
    "auth-url",
    "NEXTAUTH_URL matches the app URL",
    Boolean(authUrl) && authUrl.replace(/\/+$/, "") === appUrl.replace(/\/+$/, ""),
    "Set NEXTAUTH_URL to the same origin as NEXT_PUBLIC_APP_URL.",
  );

  required(
    "auth-secret",
    "NEXTAUTH_SECRET is at least 32 characters",
    value(env, "NEXTAUTH_SECRET").length >= 32,
    "Generate one with: node -e \"console.log(require('crypto').randomBytes(32).toString('hex'))\"",
  );

  const authSecret = value(env, "NEXTAUTH_SECRET");
  const cronSecret = value(env, "CRON_SECRET");
  required(
    "secrets-differ",
    "NEXTAUTH_SECRET and CRON_SECRET are different",
    !authSecret || !cronSecret || authSecret !== cronSecret,
    "Use a separate random secret for CRON_SECRET so a leaked session secret cannot trigger cron.",
  );

  const databaseUrl = value(env, "DATABASE_URL");
  required(
    "database-url",
    "DATABASE_URL is a Postgres URL",
    /^postgres(ql)?:\/\//i.test(databaseUrl),
    "Set DATABASE_URL to the production Supabase session-pooler URL.",
  );
  recommended(
    "database-ssl",
    "DATABASE_URL requires TLS",
    /[?&]sslmode=(require|verify-ca|verify-full)(&|$)/i.test(databaseUrl),
    "Add ?sslmode=require to DATABASE_URL so the driver refuses a plaintext connection.",
  );
  recommended(
    "direct-url",
    "DIRECT_URL is set for migrations",
    /^postgres(ql)?:\/\//i.test(value(env, "DIRECT_URL")),
    "Set DIRECT_URL so `npm run prisma:deploy` can reach the database.",
  );

  required(
    "email-provider",
    "EMAIL_PROVIDER is smtp or resend",
    emailProvider === "smtp" || emailProvider === "resend",
    "The console email provider is refused in production. Set EMAIL_PROVIDER=smtp (Gmail) or resend.",
  );
  if (emailProvider === "smtp") {
    required(
      "smtp-credentials",
      "SMTP_USER and SMTP_PASS are set",
      value(env, "SMTP_USER").length > 0 && value(env, "SMTP_PASS").length > 0,
      "Set SMTP_USER to the Gmail address and SMTP_PASS to a Google app password for it.",
    );
  } else {
    required(
      "resend-key",
      "RESEND_API_KEY is set",
      value(env, "RESEND_API_KEY").length > 0,
      "Create a Resend API key for the verified sending domain.",
    );
  }
  required(
    "email-from",
    "EMAIL_FROM is a real address",
    looksLikeEmail(emailFromAddress),
    "Set EMAIL_FROM to a real address: the Gmail address for smtp, or one on the domain verified in Resend.",
  );

  required(
    "storage-driver",
    "STORAGE_DRIVER is r2",
    storageDriver === "r2",
    "The local storage driver is refused in production. Set STORAGE_DRIVER=r2.",
  );

  const r2Keys = [
    "R2_ACCOUNT_ID",
    "R2_ACCESS_KEY_ID",
    "R2_SECRET_ACCESS_KEY",
    "R2_BUCKET",
    "R2_PRIVATE_BUCKET",
    "R2_PUBLIC_BASE_URL",
  ];
  const missingR2 = r2Keys.filter((key) => !value(env, key));
  required(
    "r2-config",
    "Every R2_* value is set",
    missingR2.length === 0,
    `Missing: ${missingR2.join(", ") || "none"}.`,
  );
  required(
    "r2-private-bucket",
    "R2_PRIVATE_BUCKET is not the public bucket",
    value(env, "R2_PRIVATE_BUCKET") !== value(env, "R2_BUCKET"),
    "Class materials need their own bucket with public access off.",
  );
  required(
    "r2-public-url",
    "R2_PUBLIC_BASE_URL is HTTPS",
    isHttps(value(env, "R2_PUBLIC_BASE_URL")),
    "Set R2_PUBLIC_BASE_URL to the public bucket host (https). Media URLs and the CSP depend on it.",
  );

  const pusherKeys = [
    "PUSHER_APP_ID",
    "PUSHER_SECRET",
    "NEXT_PUBLIC_PUSHER_KEY",
    "NEXT_PUBLIC_PUSHER_CLUSTER",
  ];
  const pusherSet = pusherKeys.filter((key) => value(env, key));
  if (pusherSet.length === 0) {
    checks.push({
      id: "pusher",
      label: "Pusher realtime chat",
      status: "warn",
      detail:
        "Not configured. Chat still works with the 8-second polling fallback, but live delivery is untested.",
    });
  } else {
    const missingPusher = pusherKeys.filter((key) => !value(env, key));
    checks.push({
      id: "pusher",
      label: "Pusher realtime chat",
      status: missingPusher.length === 0 ? "pass" : "fail",
      detail:
        missingPusher.length === 0
          ? "Configured."
          : `Partially configured. Missing: ${missingPusher.join(", ")}.`,
    });
  }

  required(
    "cron-secret",
    "CRON_SECRET is at least 32 characters",
    value(env, "CRON_SECRET").length >= 32,
    "Use a different random secret from NEXTAUTH_SECRET.",
  );

  const phoneVerification = value(env, "PHONE_VERIFICATION").toLowerCase();
  const smsProvider = value(env, "SMS_PROVIDER").toLowerCase();
  required(
    "phone-verification",
    "Phone verification has a real SMS provider when it is on",
    phoneVerification === "" ||
      phoneVerification === "off" ||
      (smsProvider !== "" && smsProvider !== "console"),
    "PHONE_VERIFICATION=signup_and_login needs a real SMS_PROVIDER; the console provider refuses to run in production.",
  );
  if (smsProvider === "bulksmsbd") {
    required(
      "bulksmsbd-keys",
      "BULKSMSBD_API_KEY and BULKSMSBD_SENDER_ID are set",
      value(env, "BULKSMSBD_API_KEY").length > 0 && value(env, "BULKSMSBD_SENDER_ID").length > 0,
      "Copy the API key and sender ID from the BulkSMSBD panel.",
    );
  }

  required(
    "payment-provider",
    "PAYMENT_PROVIDER is manual",
    paymentProvider === "manual" || paymentProvider === "",
    "The bKash merchant provider is not implemented yet (M11). Use PAYMENT_PROVIDER=manual.",
  );
  required(
    "bkash-number",
    "PLATFORM_BKASH_NUMBER is set",
    value(env, "PLATFORM_BKASH_NUMBER").length > 0,
    "Without it the pay page honestly disables submission, so students cannot pay.",
  );

  recommended(
    "support-contact",
    "At least one support contact is set",
    Boolean(value(env, "SUPPORT_WHATSAPP") || value(env, "NEXT_PUBLIC_SUPPORT_EMAIL")),
    "Set SUPPORT_WHATSAPP and/or NEXT_PUBLIC_SUPPORT_EMAIL so people can reach a human.",
  );

  recommended(
    "error-monitoring",
    "Error monitoring (Sentry) is on",
    /^https:\/\/[^\s@]+@[^\s]+\/\d+$/.test(value(env, "NEXT_PUBLIC_SENTRY_DSN")),
    "Set NEXT_PUBLIC_SENTRY_DSN to the project's DSN so crashes email an alert instead of waiting for a user report (D072).",
  );

  const failures = checks.filter((check) => check.status === "fail").length;
  const warnings = checks.filter((check) => check.status === "warn").length;

  return {
    production,
    ready: failures === 0,
    checks,
    failures,
    warnings,
  };
}
