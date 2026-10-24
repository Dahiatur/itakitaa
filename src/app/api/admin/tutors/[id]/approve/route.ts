import { ApiError, assertSameOrigin, handleApiError, jsonOk } from "@/lib/api";
import { requireAdmin } from "@/lib/current-user";
import { approveTutor } from "@/server/services/tutor-service";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    assertSameOrigin(request);
    const admin = await requireAdmin();

    const result = await approveTutor(admin.id, id);

    return jsonOk({
      ...result,
      message: `${result.name} is approved. We emailed them the good news.`,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
