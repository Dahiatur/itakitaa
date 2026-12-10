"use client";

import { getCsrfToken } from "next-auth/react";

/**
 * Asks NextAuth to update the session cookie (the same call `useSession().update`
 * makes) without needing a SessionProvider. Returns the session NextAuth sends
 * back, or null if the request failed.
 */
export async function updateSession(
  data: Record<string, unknown>,
): Promise<{ updateError?: string; user?: { id?: string } } | null> {
  try {
    const csrfToken = await getCsrfToken();
    const response = await fetch("/api/auth/session", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ csrfToken, data }),
    });
    if (!response.ok) return null;
    return (await response.json()) as { updateError?: string; user?: { id?: string } };
  } catch {
    return null;
  }
}
