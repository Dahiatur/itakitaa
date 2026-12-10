import {
  ApiError,
  assertSameOrigin,
  handleApiError,
  jsonOk,
  readJson,
} from "@/lib/api";
import { requireVerifiedUser } from "@/lib/current-user";
import { checkRateLimit } from "@/lib/rate-limit";
import { verifyPhoneCodeSchema } from "@/lib/validation/auth";
import { verifyPhoneCode } from "@/server/services/phone-verification-service";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireVerifiedUser();

    const rate = checkRateLimit(`phone-verify:${user.id}`, 20, 60 * 60 * 1000);
    if (!rate.allowed) {
      throw new ApiError(
        "RATE_LIMITED",
        "Too many tries. Please wait a while and try again.",
        429,
      );
    }

    const body = await readJson(request);
    const { code } = verifyPhoneCodeSchema.parse(body);
    await verifyPhoneCode(user.id, code);

    return jsonOk({ verified: true, message: "Your phone is confirmed. Thank you!" });
  } catch (error) {
    return handleApiError(error);
  }
}
