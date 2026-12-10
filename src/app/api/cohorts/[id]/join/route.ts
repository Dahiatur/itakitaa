import { ApiError, assertSameOrigin, handleApiError, jsonOk } from "@/lib/api";
import { requireVerifiedUser } from "@/lib/current-user";
import { checkRateLimit } from "@/lib/rate-limit";
import { joinCohort } from "@/server/services/cohort-service";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    assertSameOrigin(request);

    const user = await requireVerifiedUser();
    // Shares the 1-on-1 booking budget so seats can't be used to dodge it.
    const rate = checkRateLimit(`booking-create:${user.id}`, 20, 60 * 60 * 1000);
    if (!rate.allowed) {
      throw new ApiError(
        "RATE_LIMITED",
        "That's a lot of booking attempts. Please wait a few minutes and try again.",
        429,
      );
    }

    const booking = await joinCohort(user.id, id);
    return jsonOk({ booking });
  } catch (error) {
    return handleApiError(error);
  }
}
