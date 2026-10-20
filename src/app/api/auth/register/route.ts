import {
  assertSameOrigin,
  getClientIp,
  handleApiError,
  jsonError,
  jsonOk,
  readJson,
} from "@/lib/api";
import { checkRateLimit } from "@/lib/rate-limit";
import { registerSchema } from "@/lib/validation/auth";
import { registerUser } from "@/server/services/auth-service";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);

    const rate = checkRateLimit(
      `register:${getClientIp(request)}`,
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

    const body = await readJson(request);
    const input = registerSchema.parse(body);
    const result = await registerUser(input);

    return jsonOk(
      {
        user: result.user,
        verificationSent: result.verificationSent,
      },
      201,
    );
  } catch (error) {
    return handleApiError(error);
  }
}
