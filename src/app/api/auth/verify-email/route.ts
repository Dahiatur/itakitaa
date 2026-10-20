import {
  assertSameOrigin,
  getClientIp,
  handleApiError,
  jsonError,
  jsonOk,
  readJson,
} from "@/lib/api";
import { checkRateLimit } from "@/lib/rate-limit";
import { verifyEmailSchema } from "@/lib/validation/auth";
import { verifyEmailToken } from "@/server/services/auth-service";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);

    const rate = checkRateLimit(
      `verify:${getClientIp(request)}`,
      30,
      60 * 60 * 1000,
    );
    if (!rate.allowed) {
      return jsonError(
        "RATE_LIMITED",
        "Too many attempts. Please wait a moment and try again.",
        429,
      );
    }

    const body = await readJson(request);
    const { token } = verifyEmailSchema.parse(body);
    const email = await verifyEmailToken(token);

    return jsonOk({
      email,
      message: "Email verified. You're all set.",
    });
  } catch (error) {
    return handleApiError(error);
  }
}
