import { assertSameOrigin, handleApiError, jsonOk, readJson } from "@/lib/api";
import { requireAdminPermission } from "@/lib/admin-permissions";
import { tutorApprovalSchema } from "@/lib/validation/tutor";
import { approveTutorEdit } from "@/server/services/tutor-edit-service";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    assertSameOrigin(request);
    const admin = await requireAdminPermission("tutors.review");
    const { checks } = tutorApprovalSchema.parse(await readJson(request));
    const result = await approveTutorEdit(admin.id, id, checks);
    return jsonOk({ ...result, message: `${result.name}'s changes are live.` });
  } catch (error) {
    return handleApiError(error);
  }
}
