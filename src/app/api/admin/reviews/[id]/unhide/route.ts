import {
  assertSameOrigin,
  handleApiError,
  jsonOk,
} from "@/lib/api";
import { requireAdmin } from "@/lib/current-user";
import { unhideReview } from "@/server/services/review-service";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: { id: string } },
) {
  try {
    assertSameOrigin(request);
    const admin = await requireAdmin();
    const result = await unhideReview(admin.id, params.id);

    return jsonOk({
      ...result,
      message:
        "Review visible again and the tutor's public rating recalculated.",
    });
  } catch (error) {
    return handleApiError(error);
  }
}
