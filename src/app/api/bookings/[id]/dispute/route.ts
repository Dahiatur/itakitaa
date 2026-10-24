import {
  ApiError,
  assertSameOrigin,
  handleApiError,
  jsonOk,
  readJson,
} from "@/lib/api";
import { requireVerifiedUser } from "@/lib/current-user";
import { checkRateLimit } from "@/lib/rate-limit";
import { openDisputeSchema } from "@/lib/validation/completion";
import { openBookingDispute } from "@/server/services/completion-service";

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
      `booking-dispute:${user.id}`,
      5,
      60 * 60 * 1000,
    );
    if (!rate.allowed) {
      throw new ApiError(
        "RATE_LIMITED",
        "You've opened a few concerns already. Please wait before sending another.",
        429,
      );
    }

    const input = openDisputeSchema.parse(await readJson(request));
    const result = await openBookingDispute(user.id, id, input);
    return jsonOk(result, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
