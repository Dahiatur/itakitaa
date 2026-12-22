import { assertSameOrigin, handleApiError, jsonError, jsonOk } from "@/lib/api";
import { getAdminAwaitingCode } from "@/lib/current-user";
import { checkRateLimit } from "@/lib/rate-limit";
import { startFirstSetup } from "@/server/services/admin-two-factor-service";

export const dynamic = "force-dynamic";

/**
 * First-time two-factor setup for an admin who has just logged in (D080):
 * the QR code and the recovery codes to save. The code that finishes setup
 * goes through the session update, like every admin login code.
 */
export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await getAdminAwaitingCode();
    if (!user) {
      return jsonError("UNAUTHENTICATED", "Please log in again to set up two-factor login.", 401);
    }
    const rate = checkRateLimit(`admin-2fa-setup:${user.id}`, 20, 60 * 60 * 1000);
    if (!rate.allowed) {
      return jsonError("RATE_LIMITED", "Too many tries. Please wait a while and try again.", 429);
    }
    const details = await startFirstSetup(user.id);
    return jsonOk({
      qrDataUrl: details.qrDataUrl,
      secretForTyping: details.secretForTyping,
      recoveryCodes: details.recoveryCodes,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
