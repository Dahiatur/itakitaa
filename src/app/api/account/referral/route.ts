import {
  ApiError,
  assertSameOrigin,
  handleApiError,
  jsonOk,
  readJson,
} from "@/lib/api";
import { requireVerifiedUser } from "@/lib/current-user";
import { checkRateLimit } from "@/lib/rate-limit";
import { referralCodeSchema } from "@/lib/validation/referral";
import { attachReferral } from "@/server/services/referral-service";

export const dynamic = "force-dynamic";

/** Add a friend's code after signing up, e.g. after Google sign-up (D070). */
export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireVerifiedUser();
    const rate = checkRateLimit(`referral-code:${user.id}`, 10, 60 * 60 * 1000);
    if (!rate.allowed) {
      throw new ApiError("RATE_LIMITED", "Too many tries. Please wait a while.", 429);
    }
    const { code } = referralCodeSchema.parse(await readJson(request));
    const result = await attachReferral(user.id, code);
    return jsonOk({
      ...result,
      message: `Code added. ৳${result.friendDiscount} comes off your first session automatically.`,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
