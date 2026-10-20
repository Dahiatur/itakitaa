import {
  assertSameOrigin,
  getClientIp,
  handleApiError,
  jsonError,
  jsonOk,
  readJson,
} from "@/lib/api";
import { checkRateLimit } from "@/lib/rate-limit";
import { forgotPasswordSchema } from "@/lib/validation/auth";
import { requestPasswordReset } from "@/server/services/auth-service";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);

    const rate = checkRateLimit(
      `forgot-password:${getClientIp(request)}`,
      10,
      60 * 60 * 1000,
    );
    if (!rate.allowed) {
      return jsonError(
        "RATE_LIMITED",
        "Too many reset requests. Please try again later.",
        429,
      );
    }

    const body = await readJson(request);
    const { email } = forgotPasswordSchema.parse(body);
    await requestPasswordReset(email);

    return jsonOk({
      message:
        "If that email is registered, a reset link is on its way. Check spam too.",
    });
  } catch (error) {
    return handleApiError(error);
  }
}
