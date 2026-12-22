import { assertSameOrigin, handleApiError, jsonOk, readJson } from "@/lib/api";
import { requireAdminPermission } from "@/lib/admin-permissions";
import { tutorRejectionSchema } from "@/lib/validation/tutor";
import { rejectTutorEdit } from "@/server/services/tutor-edit-service";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    assertSameOrigin(request);
    const admin = await requireAdminPermission("tutors.review");
    const { reason } = tutorRejectionSchema.parse(await readJson(request));
    const result = await rejectTutorEdit(admin.id, id, reason);
    return jsonOk({ ...result, message: `Note sent to ${result.name}.` });
  } catch (error) {
    return handleApiError(error);
  }
}
