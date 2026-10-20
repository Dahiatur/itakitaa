import {
  assertSameOrigin,
  getClientIp,
  handleApiError,
  jsonError,
  jsonOk,
  readJson,
} from "@/lib/api";
import { checkRateLimit } from "@/lib/rate-limit";
import { resendVerificationSchema } from "@/lib/validation/auth";
import { resendVerificationEmail } from "@/server/services/auth-service";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);

    const rate = checkRateLimit(
      `resend-verification:${getClientIp(request)}`,
      10,
      60 * 60 * 1000,
    );
    if (!rate.allowed) {
      return jsonError(
        "RATE_LIMITED",
        "Too many email requests. Please try again later.",
        429,
      );
    }

    const body = await readJson(request);
    const { email } = resendVerificationSchema.parse(body);
    const result = await resendVerificationEmail(email);

    return jsonOk({
      sent: result.sent,
      cooldown: result.cooldown,
      message: result.cooldown
        ? "We sent one recently. Check your inbox (and spam) before trying again."
        : "If that email needs verifying, a fresh link is on its way.",
    });
  } catch (error) {
    return handleApiError(error);
  }
}
