import {
  ApiError,
  assertSameOrigin,
  handleApiError,
  jsonOk,
} from "@/lib/api";
import { requireVerifiedUser } from "@/lib/current-user";
import { checkRateLimit } from "@/lib/rate-limit";
import { sendPhoneCode } from "@/server/services/phone-verification-service";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireVerifiedUser();

    const rate = checkRateLimit(`phone-send:${user.id}`, 5, 60 * 60 * 1000);
    if (!rate.allowed) {
      throw new ApiError(
        "RATE_LIMITED",
        "Too many code requests. Please wait a while and try again.",
        429,
      );
    }

    const result = await sendPhoneCode(user.id);

    return jsonOk({
      ...result,
      message: result.alreadyVerified
        ? "Your phone is already confirmed."
        : result.cooldown
          ? "We just sent a code. Give it a minute before asking for another."
          : `We sent a 6-digit code to ${result.maskedPhone}.`,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
