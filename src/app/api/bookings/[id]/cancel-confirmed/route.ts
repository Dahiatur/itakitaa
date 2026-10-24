import {
  ApiError,
  assertSameOrigin,
  handleApiError,
  jsonOk,
  readJson,
} from "@/lib/api";
import { requireVerifiedUser } from "@/lib/current-user";
import { checkRateLimit } from "@/lib/rate-limit";
import { cancelConfirmedBooking } from "@/server/services/payment-service";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    assertSameOrigin(request);

    const user = await requireVerifiedUser();
    if (user.role !== "STUDENT") {
      throw new ApiError(
        "STUDENT_ONLY",
        "Only the student on a booking can cancel it here. Please contact support.",
        403,
      );
    }

    const rate = checkRateLimit(
      `booking-cancel-confirmed:${user.id}`,
      10,
      60 * 60 * 1000,
    );
    if (!rate.allowed) {
      throw new ApiError(
        "RATE_LIMITED",
        "That's a lot of cancellation attempts. Please contact support and we'll help.",
        429,
      );
    }

    // Body is optional for this route; a malformed/empty body is fine.
    let note: string | undefined;
    try {
      const body = (await readJson(request)) as { note?: unknown };
      if (body && typeof body.note === "string") {
        note = body.note.slice(0, 500);
      }
    } catch {
      note = undefined;
    }

    const result = await cancelConfirmedBooking(
      user.id,
      id,
      "STUDENT",
      { note },
    );

    return jsonOk(result);
  } catch (error) {
    return handleApiError(error);
  }
}
