import {
  assertSameOrigin,
  handleApiError,
  jsonOk,
  readJson,
} from "@/lib/api";
import { requireAdmin } from "@/lib/current-user";
import { hideReviewSchema } from "@/lib/validation/review";
import { hideReview } from "@/server/services/review-service";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    assertSameOrigin(request);
    const admin = await requireAdmin();
    const input = hideReviewSchema.parse(await readJson(request));
    const result = await hideReview(admin.id, id, input.reason);

    return jsonOk({
      ...result,
      message:
        "Review hidden and the tutor's public rating recalculated. The audit log has the reason.",
    });
  } catch (error) {
    return handleApiError(error);
  }
}
