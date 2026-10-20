import {
  ApiError,
  assertSameOrigin,
  handleApiError,
  jsonOk,
  readJson,
} from "@/lib/api";
import { requireUser, requireVerifiedUser } from "@/lib/current-user";
import { checkRateLimit } from "@/lib/rate-limit";
import { availabilityWindowSchema } from "@/lib/validation/availability";
import {
  createAvailabilityWindow,
  listAvailability,
} from "@/server/services/availability-service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await requireUser();
    const windows = await listAvailability(user.id);
    return jsonOk({ windows });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);

    const user = await requireVerifiedUser();
    const rate = checkRateLimit(
      `availability-save:${user.id}`,
      60,
      60 * 60 * 1000,
    );
    if (!rate.allowed) {
      throw new ApiError(
        "RATE_LIMITED",
        "That's a lot of changes in a short time. Please take a breath and try again in a few minutes.",
        429,
      );
    }

    const body = await readJson(request);
    const input = availabilityWindowSchema.parse(body);
    const window = await createAvailabilityWindow(user.id, input);

    return jsonOk({ window });
  } catch (error) {
    return handleApiError(error);
  }
}
