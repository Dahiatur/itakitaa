import {
  ApiError,
  assertSameOrigin,
  handleApiError,
  jsonOk,
} from "@/lib/api";
import { requireVerifiedUser } from "@/lib/current-user";
import { checkRateLimit } from "@/lib/rate-limit";
import { cancelUnpaidBooking } from "@/server/services/booking-service";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    assertSameOrigin(request);

    const user = await requireVerifiedUser();
    const rate = checkRateLimit(`booking-cancel:${user.id}`, 20, 60 * 60 * 1000);
    if (!rate.allowed) {
      throw new ApiError(
        "RATE_LIMITED",
        "You've cancelled a few holds already. Please wait a little before trying again.",
        429,
      );
    }

    const result = await cancelUnpaidBooking(id, user.id);

    return jsonOk({ booking: result });
  } catch (error) {
    return handleApiError(error);
  }
}
