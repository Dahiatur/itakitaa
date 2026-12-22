import {
  assertSameOrigin,
  getClientIp,
  handleApiError,
  jsonError,
  jsonOk,
  readJson,
} from "@/lib/api";
import { checkPasswordLogin } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { loginSchema } from "@/lib/validation/auth";
import {
  loginCodeRequired,
  sendPhoneCode,
} from "@/server/services/phone-verification-service";

export const dynamic = "force-dynamic";

/**
 * First step of a student login when SMS codes are on (D048): check the
 * password with the same lockout as NextAuth, then text a code. The session
 * is only issued by NextAuth once the code is entered.
 */
export async function POST(request: Request) {
  try {
    assertSameOrigin(request);

    const rate = checkRateLimit(
      `login-code:${getClientIp(request)}`,
      20,
      60 * 60 * 1000,
    );
    if (!rate.allowed) {
      return jsonError(
        "RATE_LIMITED",
        "Too many login attempts. Please wait a while and try again.",
        429,
      );
    }

    const body = await readJson(request);
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(
        "INVALID_LOGIN",
        "That email or password didn't match. Try again, or reset your password.",
        401,
      );
    }

    const user = await checkPasswordLogin(parsed.data.email, parsed.data.password);
    if (!user) {
      return jsonError(
        "INVALID_LOGIN",
        "That email or password didn't match. Try again, or reset your password.",
        401,
      );
    }

    if (!(await loginCodeRequired(user.role))) {
      // Admins confirm with their authenticator app on the next screen (D080).
      return jsonOk({ codeRequired: false, adminCodeNext: user.role === "ADMIN" });
    }

    const result = await sendPhoneCode(user.id);
    return jsonOk({
      codeRequired: true,
      maskedPhone: result.maskedPhone,
      firstTime: !user.phoneVerifiedAt,
      message: result.cooldown
        ? `We just sent a code to ${result.maskedPhone}. Please wait a minute before requesting another.`
        : `We sent a 6-digit code to ${result.maskedPhone}.`,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
