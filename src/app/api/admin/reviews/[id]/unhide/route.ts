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
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    assertSameOrigin(request);
    const admin = await requireAdmin();
    const result = await unhideReview(admin.id, id);

    return jsonOk({
      ...result,
      message:
        "Review visible again and the tutor's public rating recalculated.",
    });
  } catch (error) {
    return handleApiError(error);
  }
}
