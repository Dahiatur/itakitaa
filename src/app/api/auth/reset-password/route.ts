import {
  assertSameOrigin,
  getClientIp,
  handleApiError,
  jsonError,
  jsonOk,
  readJson,
} from "@/lib/api";
import { checkRateLimit } from "@/lib/rate-limit";
import { resetPasswordSchema } from "@/lib/validation/auth";
import { resetPasswordWithToken } from "@/server/services/auth-service";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);

    const rate = checkRateLimit(
      `reset-password:${getClientIp(request)}`,
      20,
      60 * 60 * 1000,
    );
    if (!rate.allowed) {
      return jsonError(
        "RATE_LIMITED",
        "Too many attempts. Please try again later.",
        429,
      );
    }

    const body = await readJson(request);
    const { token, password } = resetPasswordSchema.parse(body);
    await resetPasswordWithToken(token, password);

    return jsonOk({
      message:
        "Password updated. Log in with your new password — old sessions are now signed out.",
    });
  } catch (error) {
    return handleApiError(error);
  }
}
