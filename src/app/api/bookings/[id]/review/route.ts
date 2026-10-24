import {
  ApiError,
  assertSameOrigin,
  handleApiError,
  jsonOk,
  readJson,
} from "@/lib/api";
import { requireVerifiedUser } from "@/lib/current-user";
import { checkRateLimit } from "@/lib/rate-limit";
import { createReviewSchema } from "@/lib/validation/review";
import { createReview } from "@/server/services/review-service";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    assertSameOrigin(request);

    const user = await requireVerifiedUser();
    const rate = checkRateLimit(`review:${user.id}`, 10, 60 * 60 * 1000);
    if (!rate.allowed) {
      throw new ApiError(
        "RATE_LIMITED",
        "You've sent a few review attempts already. Please try again later.",
        429,
      );
    }

    const input = createReviewSchema.parse(await readJson(request));
    const result = await createReview(user.id, id, input);

    return jsonOk(
      {
        ...result,
        message:
          "Thank you for the review. It's live on your tutor's profile now.",
      },
      201,
    );
  } catch (error) {
    return handleApiError(error);
  }
}
