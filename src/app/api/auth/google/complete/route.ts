import type { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";
import {
  ApiError,
  assertSameOrigin,
  getClientIp,
  handleApiError,
  jsonError,
  jsonOk,
  readJson,
} from "@/lib/api";
import { getAuthSecret } from "@/lib/env";
import { checkRateLimit } from "@/lib/rate-limit";
import { googleSignupSchema } from "@/lib/validation/auth";
import { completeGoogleSignup } from "@/server/services/google-auth-service";

export const dynamic = "force-dynamic";

/**
 * Last step of a sign-up that started with Google (D053). The Google id and
 * email come from the signed session cookie, never from the request body.
 */
export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);

    const rate = checkRateLimit(
      `google-signup:${getClientIp(request)}`,
      10,
      60 * 60 * 1000,
    );
    if (!rate.allowed) {
      return jsonError(
        "RATE_LIMITED",
        "Too many sign-up attempts from this connection. Please try again later.",
        429,
      );
    }

    const token = await getToken({ req: request, secret: getAuthSecret() });
    if (!token?.pendingGoogle || token.uid) {
      throw new ApiError(
        "GOOGLE_SESSION_MISSING",
        "Your Google sign-in timed out. Please tap “Continue with Google” again.",
        401,
      );
    }

    const body = await readJson(request);
    const input = googleSignupSchema(token.pendingGoogle.email).parse(body);
    const user = await completeGoogleSignup(token.pendingGoogle, input);

    return jsonOk({ user: { id: user.id, role: user.role } }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
