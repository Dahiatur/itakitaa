import {
  ApiError,
  assertSameOrigin,
  handleApiError,
  jsonOk,
  readJson,
} from "@/lib/api";
import { requireVerifiedUser } from "@/lib/current-user";
import { checkRateLimit } from "@/lib/rate-limit";
import { availabilityWindowSchema } from "@/lib/validation/availability";
import {
  deleteAvailabilityWindow,
  updateAvailabilityWindow,
} from "@/server/services/availability-service";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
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
    const window = await updateAvailabilityWindow(user.id, id, input);

    return jsonOk({ window });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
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

    const result = await deleteAvailabilityWindow(user.id, id);

    return jsonOk(result);
  } catch (error) {
    return handleApiError(error);
  }
}
