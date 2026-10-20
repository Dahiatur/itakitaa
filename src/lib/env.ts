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
