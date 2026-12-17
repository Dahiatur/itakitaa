import { createHmac, timingSafeEqual } from "crypto";
import { getAuthSecret } from "@/lib/env";

/**
 * Small signed tokens for links sent by email (D069): a parent confirming
 * they want session notes, or stopping them. The token carries its own data,
 * so no table is needed; the email address is part of what is signed, so a
 * link stops working once the student changes the address.
 */

export type ParentLinkAction = "confirm" | "stop";

type Payload = { a: ParentLinkAction; u: string; e: string; x: number };

function sign(body: string, secret: string): string {
  return createHmac("sha256", secret).update(`parent-link:${body}`).digest("base64url");
}

export function createParentLinkToken(
  input: { action: ParentLinkAction; userId: string; email: string; expiresAt: Date | null },
  secret: string = getAuthSecret(),
): string {
  const payload: Payload = {
    a: input.action,
    u: input.userId,
    e: input.email.toLowerCase(),
    x: input.expiresAt ? input.expiresAt.getTime() : 0,
  };
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${body}.${sign(body, secret)}`;
}

export function readParentLinkToken(
  token: string,
  now: Date = new Date(),
  secret: string = getAuthSecret(),
): { action: ParentLinkAction; userId: string; email: string } | null {
  const [body, signature] = token.split(".");
  if (!body || !signature) return null;
  const expected = Buffer.from(sign(body, secret));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as Payload;
    if (payload.a !== "confirm" && payload.a !== "stop") return null;
    if (typeof payload.u !== "string" || typeof payload.e !== "string") return null;
    if (payload.x && payload.x < now.getTime()) return null;
    return { action: payload.a, userId: payload.u, email: payload.e };
  } catch {
    return null;
  }
}
