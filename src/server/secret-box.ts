import { createCipheriv, createDecipheriv, createHmac, randomBytes } from "crypto";
import { getAdminTotpKey } from "@/lib/env";

/**
 * Encrypts small secrets at rest (D080): AES-256-GCM with ADMIN_TOTP_KEY.
 * Stored as "v1.<iv>.<tag>.<ciphertext>" in base64url. A database copy alone
 * can't produce admin codes.
 */

export function sealSecret(plain: string, key: Buffer = getAdminTotpKey()): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const body = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return ["v1", iv, tag, body].map((part) => (typeof part === "string" ? part : part.toString("base64url"))).join(".");
}

/** Returns null when the value was changed or sealed with another key. */
export function openSecret(sealed: string, key: Buffer = getAdminTotpKey()): string | null {
  const [version, iv, tag, body] = sealed.split(".");
  if (version !== "v1" || !iv || !tag || !body) return null;
  try {
    const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(iv, "base64url"));
    decipher.setAuthTag(Buffer.from(tag, "base64url"));
    return Buffer.concat([decipher.update(Buffer.from(body, "base64url")), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}

/** Keyed hash for recovery codes, so a database copy can't be guessed offline. */
export function keyedHash(value: string, key: Buffer = getAdminTotpKey()): string {
  return createHmac("sha256", key).update(`recovery:${value}`).digest("hex");
}
