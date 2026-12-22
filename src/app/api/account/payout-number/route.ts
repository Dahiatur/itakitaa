import {
  ApiError,
  assertSameOrigin,
  handleApiError,
  jsonOk,
  readJson,
} from "@/lib/api";
import { requireVerifiedUser } from "@/lib/current-user";
import { checkRateLimit } from "@/lib/rate-limit";
import { payoutNumberSchema } from "@/lib/validation/payout";
import { requestPayoutNumberChange } from "@/server/services/payout-account-service";

export const dynamic = "force-dynamic";

/** A tutor adds or changes their bKash payout number (D081). */
export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireVerifiedUser();
    if (user.role !== "TUTOR") {
      throw new ApiError("NOT_A_TUTOR", "Only tutors have a payout number.", 403);
    }
    const rate = checkRateLimit(`payout-number:${user.id}`, 10, 60 * 60 * 1000);
    if (!rate.allowed) {
      throw new ApiError("RATE_LIMITED", "Please wait a while before trying again.", 429);
    }
    const input = payoutNumberSchema.parse(await readJson(request));
    const result = await requestPayoutNumberChange(user.id, input, {
      userAgent: request.headers.get("user-agent"),
    });
    return jsonOk({
      ...result,
      message: `Almost done. We've emailed ${user.email} a link to confirm ${result.maskedNumber}. It works for 24 hours.`,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
