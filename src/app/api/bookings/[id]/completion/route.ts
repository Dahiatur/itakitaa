import {
  ApiError,
  assertSameOrigin,
  handleApiError,
  jsonOk,
} from "@/lib/api";
import { requireVerifiedUser } from "@/lib/current-user";
import { checkRateLimit } from "@/lib/rate-limit";
import { confirmBookingCompletion } from "@/server/services/completion-service";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    assertSameOrigin(request);

    const user = await requireVerifiedUser();
    const rate = checkRateLimit(
      `booking-completion:${user.id}`,
      20,
      60 * 60 * 1000,
    );
    if (!rate.allowed) {
      throw new ApiError(
        "RATE_LIMITED",
        "That's a lot of confirmation attempts. Please refresh and try again later.",
        429,
      );
    }

    const result = await confirmBookingCompletion(user.id, id);
    return jsonOk(result);
  } catch (error) {
    return handleApiError(error);
  }
}
