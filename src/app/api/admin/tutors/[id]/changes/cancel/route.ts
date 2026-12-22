import { assertSameOrigin, handleApiError, jsonOk } from "@/lib/api";
import { requireAdminPermission } from "@/lib/admin-permissions";
import { cancelTutorChangeRequest } from "@/server/services/tutor-change-service";

export const dynamic = "force-dynamic";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    assertSameOrigin(request);
    const admin = await requireAdminPermission("tutors.review");
    await cancelTutorChangeRequest(admin.id, id);
    return jsonOk({ message: "Request cancelled." });
  } catch (error) {
    return handleApiError(error);
  }
}
