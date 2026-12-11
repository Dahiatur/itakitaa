import type { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";
import {
  ApiError,
  assertSameOrigin,
  getClientIp,
  handleApiError,
  jsonError,
  jsonOk,
} from "@/lib/api";
import { getAuthSecret } from "@/lib/env";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  loginCodeRequired,
  sendPhoneCode,
} from "@/server/services/phone-verification-service";

export const dynamic = "force-dynamic";

/**
 * Texts the login code to a student who signed in with Google while SMS
 * codes are on (D048, D053). The code is checked by a NextAuth session update.
 */
export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);

    const rate = checkRateLimit(
      `google-phone-code:${getClientIp(request)}`,
      20,
      60 * 60 * 1000,
    );
    if (!rate.allowed) {
      return jsonError(
        "RATE_LIMITED",
        "Too many code requests. Please wait a while and try again.",
        429,
      );
    }

    const token = await getToken({ req: request, secret: getAuthSecret() });
    if (!token?.uid) {
      throw new ApiError("UNAUTHENTICATED", "Please log in to continue.", 401);
    }
    if (token.phoneCodeVerified || !(await loginCodeRequired(token.role ?? ""))) {
      return jsonOk({ codeRequired: false });
    }

    const result = await sendPhoneCode(token.uid);
    return jsonOk({
      codeRequired: true,
      maskedPhone: result.maskedPhone,
      message: result.cooldown
        ? `We just sent a code to ${result.maskedPhone}. Give it a minute before asking for another.`
        : `We sent a 6-digit code to ${result.maskedPhone}.`,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
