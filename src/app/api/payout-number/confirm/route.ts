import {
  ApiError,
  assertSameOrigin,
  getClientIp,
  handleApiError,
  jsonOk,
  readJson,
} from "@/lib/api";
import { checkRateLimit } from "@/lib/rate-limit";
import { payoutNumberConfirmSchema } from "@/lib/validation/payout";
import { confirmPayoutNumberChange } from "@/server/services/payout-account-service";

export const dynamic = "force-dynamic";

const holdFormat = new Intl.DateTimeFormat("en-BD", {
  weekday: "long",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "Asia/Dhaka",
});

/**
 * The tutor presses Confirm on the page the emailed link opens (D081). A
 * button press rather than the link itself, so mail scanners can't confirm.
 */
export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const rate = checkRateLimit(`payout-confirm:${getClientIp(request)}`, 20, 60 * 60 * 1000);
    if (!rate.allowed) {
      throw new ApiError("RATE_LIMITED", "Please try again in a little while.", 429);
    }
    const { token } = payoutNumberConfirmSchema.parse(await readJson(request));
    const result = await confirmPayoutNumberChange(token);
    return jsonOk({
      ...result,
      message: result.holdEndsAt
        ? `Confirmed. Payouts go to ${result.maskedNumber} from ${holdFormat.format(result.holdEndsAt)}.`
        : `Confirmed. Payouts go to ${result.maskedNumber}.`,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
