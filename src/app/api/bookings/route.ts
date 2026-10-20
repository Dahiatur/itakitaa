import {
  ApiError,
  assertSameOrigin,
  handleApiError,
  jsonOk,
  readJson,
} from "@/lib/api";
import { requireVerifiedUser } from "@/lib/current-user";
import { checkRateLimit } from "@/lib/rate-limit";
import { createBookingSchema } from "@/lib/validation/booking";
import { createBooking } from "@/server/services/booking-service";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);

    const user = await requireVerifiedUser();
    const rate = checkRateLimit(
      `booking-create:${user.id}`,
      20,
      60 * 60 * 1000,
    );
    if (!rate.allowed) {
      throw new ApiError(
        "RATE_LIMITED",
        "That's a lot of booking attempts. Please wait a few minutes and try again.",
        429,
      );
    }

    const body = await readJson(request);
    const input = createBookingSchema.parse(body);
    const booking = await createBooking(user.id, input);

    return jsonOk({ booking });
  } catch (error) {
    return handleApiError(error);
  }
}
