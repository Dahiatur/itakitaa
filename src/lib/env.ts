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

export function getEmailProviderName(): "console" | "resend" {
  const value = (process.env.EMAIL_PROVIDER || "console").toLowerCase();
  if (value === "resend") return "resend";
  if (value === "console") {
    if (isProduction) {
      throw new Error(
        "EMAIL_PROVIDER=console is not allowed in production. Use resend.",
      );
    }
    return "console";
  }
  throw new Error(`Unknown EMAIL_PROVIDER: ${value}`);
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
