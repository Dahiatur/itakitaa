export const isProduction = process.env.NODE_ENV === "production";

export function getAppUrl(): string {
  const url =
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.NEXTAUTH_URL ||
    "http://localhost:3000";
  return url.replace(/\/+$/, "");
}

export function getAuthSecret(): string {
  const secret = process.env.NEXTAUTH_SECRET;
  if (secret && secret.length >= 32) return secret;
  if (isProduction) {
    throw new Error(
      "NEXTAUTH_SECRET is missing or too short. Set a 32+ character secret in production.",
    );
  }
  return "dev-only-insecure-secret-change-me-please-32";
}

/**
 * Key that encrypts admin two-factor secrets and keys recovery-code hashes
 * (D080): 32 random bytes as 64 hex characters. Required in production.
 */
export function getAdminTotpKey(): Buffer {
  const value = (process.env.ADMIN_TOTP_KEY || "").trim();
  if (/^[0-9a-f]{64}$/i.test(value)) return Buffer.from(value, "hex");
  if (isProduction) {
    throw new Error("ADMIN_TOTP_KEY is missing. Set 64 hex characters (32 bytes) in production.");
  }
  // Dev and tests only: a fixed, public key.
  return Buffer.alloc(32, 7);
}

export type EmailProviderName = "console" | "resend" | "smtp";

export function getEmailProviderName(): EmailProviderName {
  const value = (process.env.EMAIL_PROVIDER || "console").trim().toLowerCase();
  if (value === "resend" || value === "smtp") return value;
  if (value === "console") {
    if (isProduction) {
      throw new Error(
        "EMAIL_PROVIDER=console is not allowed in production. Use smtp or resend.",
      );
    }
    return "console";
  }
  throw new Error(`Unknown EMAIL_PROVIDER: ${value}`);
}

export type SmtpConfig = {
  host: string;
  port: number;
  user: string;
  pass: string;
};

/**
 * SMTP settings (D063). Defaults to Gmail on port 465, so a Gmail address and
 * a Google app password are all that is needed. Throws when user or password
 * is missing so a send fails loudly instead of silently.
 */
export function getSmtpConfig(
  env: Record<string, string | undefined> = process.env,
): SmtpConfig {
  const host = env.SMTP_HOST?.trim() || "smtp.gmail.com";
  const port = Number(env.SMTP_PORT?.trim() || "465");
  const user = env.SMTP_USER?.trim() ?? "";
  // Google shows app passwords in groups of four; the spaces are not part of it.
  const pass = (env.SMTP_PASS ?? "").replace(/\s+/g, "");
  if (!user || !pass) {
    throw new Error("SMTP_USER and SMTP_PASS must both be set for EMAIL_PROVIDER=smtp.");
  }
  if (!Number.isInteger(port) || port <= 0) {
    throw new Error(`SMTP_PORT is not a valid port: ${env.SMTP_PORT}`);
  }
  return { host, port, user, pass };
}

export function getEmailFrom(): string {
  return process.env.EMAIL_FROM || "itakitaa <hello@itakitaa.com>";
}

export function getAdminEmail(): string | null {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  return email || null;
}

/** Platform bKash number for manual payments. Empty means "not configured". */
export function getPlatformBkashNumber(): string | null {
  const number = process.env.PLATFORM_BKASH_NUMBER?.trim();
  return number ? number : null;
}

export function getSupportWhatsapp(): string | null {
  const number = process.env.SUPPORT_WHATSAPP?.trim();
  return number ? number : null;
}

/**
 * Monitored support inbox for the footer, policies, and error pages. Falls back
 * to the address inside EMAIL_FROM so a deployment that can send mail always
 * shows a real reply address instead of an invented one.
 */
export function getSupportEmail(): string | null {
  const explicit = process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim();
  if (explicit) return explicit;

  const from = process.env.EMAIL_FROM?.trim();
  if (!from) return null;
  const match = from.match(/[^\s<>"]+@[^\s<>"]+\.[^\s<>"]+/);
  return match ? match[0] : null;
}

export type PusherServerConfig = {
  appId: string;
  key: string;
  secret: string;
  cluster: string;
};

/**
 * Pusher is optional. When every value is empty the chat uses polling. A
 * half-configured deployment throws instead of silently losing realtime.
 */
export function getPusherServerConfig(): PusherServerConfig | null {
  const config = {
    appId: process.env.PUSHER_APP_ID?.trim() || "",
    key: process.env.NEXT_PUBLIC_PUSHER_KEY?.trim() || "",
    secret: process.env.PUSHER_SECRET?.trim() || "",
    cluster: process.env.NEXT_PUBLIC_PUSHER_CLUSTER?.trim() || "",
  };

  if (!config.appId && !config.key && !config.secret && !config.cluster) {
    return null;
  }

  const missing = Object.entries(config)
    .filter(([, value]) => !value)
    .map(([name]) => name);

  if (missing.length > 0) {
    throw new Error(
      `Pusher is partially configured; missing ${missing.join(", ")}.`,
    );
  }

  return config;
}

/** Public values passed to the browser. Both must exist to enable Pusher. */
export function getPusherClientConfig(): { key: string; cluster: string } | null {
  const key = process.env.NEXT_PUBLIC_PUSHER_KEY?.trim() || "";
  const cluster = process.env.NEXT_PUBLIC_PUSHER_CLUSTER?.trim() || "";
  return key && cluster ? { key, cluster } : null;
}

export type PhoneVerificationMode = "off" | "signup_and_login";

/**
 * Whether students must enter an SMS code sent to their phone when they log
 * in. The first login after signup also confirms the phone. Off by default so
 * nothing changes until an SMS provider is chosen (D048).
 */
export function getPhoneVerificationMode(): PhoneVerificationMode {
  const value = (process.env.PHONE_VERIFICATION || "off").toLowerCase();
  if (value === "off") return "off";
  if (value === "signup_and_login") return "signup_and_login";
  throw new Error(`Unknown PHONE_VERIFICATION: ${value}`);
}

export type SmsProviderName = "console" | "bulksmsbd";

export function getSmsProviderName(): SmsProviderName {
  const value = (process.env.SMS_PROVIDER || "console").toLowerCase();
  if (value === "console") return "console";
  if (value === "bulksmsbd") return "bulksmsbd";
  throw new Error(`Unknown SMS_PROVIDER: ${value}`);
}

export type PaymentProviderName = "manual" | "bkash";

export function getPaymentProviderName(): PaymentProviderName {
  const value = (process.env.PAYMENT_PROVIDER || "manual").toLowerCase();
  if (value === "manual") return "manual";
  if (value === "bkash") return "bkash";
  throw new Error(`Unknown PAYMENT_PROVIDER: ${value}`);
}

export type StorageDriverName = "local" | "r2";

export function getStorageDriverName(): StorageDriverName {
  const value = (process.env.STORAGE_DRIVER || "local").toLowerCase();

  if (value === "r2") return "r2";
  if (value === "local") {
    if (isProduction) {
      throw new Error(
        "STORAGE_DRIVER=local is not allowed in production. Use r2.",
      );
    }
    return "local";
  }

  throw new Error(`Unknown STORAGE_DRIVER: ${value}`);
}

export type R2Config = {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
  publicBaseUrl: string;
};

export function getR2Config(): R2Config {
  const config = {
    accountId: process.env.R2_ACCOUNT_ID?.trim() || "",
    accessKeyId: process.env.R2_ACCESS_KEY_ID?.trim() || "",
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY?.trim() || "",
    bucket: process.env.R2_BUCKET?.trim() || "",
    publicBaseUrl: (process.env.R2_PUBLIC_BASE_URL?.trim() || "").replace(
      /\/+$/,
      "",
    ),
  };

  const missing = Object.entries({
    R2_ACCOUNT_ID: config.accountId,
    R2_ACCESS_KEY_ID: config.accessKeyId,
    R2_SECRET_ACCESS_KEY: config.secretAccessKey,
    R2_BUCKET: config.bucket,
    R2_PUBLIC_BASE_URL: config.publicBaseUrl,
  })
    .filter(([, value]) => !value)
    .map(([name]) => name);

  if (missing.length > 0) {
    throw new Error(
      `STORAGE_DRIVER=r2 is missing: ${missing.join(", ")}. Add them to .env.`,
    );
  }

  return config;
}

/**
 * The bucket for class materials, which must have no public access (D083).
 * Null when unset or when it is the public media bucket, so private files can
 * never fall back into public storage.
 */
export function getR2PrivateBucket(): string | null {
  const bucket = process.env.R2_PRIVATE_BUCKET?.trim() || "";
  if (!bucket || bucket === process.env.R2_BUCKET?.trim()) return null;
  return bucket;
}

/**
 * Google sign-in (D053). Both values come from the Google Cloud OAuth client.
 * When either is empty the Google button is hidden and nothing else changes.
 */
export function getGoogleAuthConfig(): {
  clientId: string;
  clientSecret: string;
} | null {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim() || "";
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim() || "";
  return clientId && clientSecret ? { clientId, clientSecret } : null;
}

/**
 * True on the live site: Vercel's production environment, or a production
 * build outside Vercel. Preview deployments are not production. A test copy on
 * Cloudflare says so with NEXT_PUBLIC_DEPLOY_ENV=preview (D100).
 */
export function isProductionDeployment(env: NodeJS.ProcessEnv = process.env): boolean {
  const deployment = env.VERCEL_ENV || env.NEXT_PUBLIC_DEPLOY_ENV;
  if (deployment) return deployment === "production";
  return env.NODE_ENV === "production";
}
