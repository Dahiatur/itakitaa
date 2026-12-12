import { assertSameOrigin, handleApiError, jsonOk, readJson } from "@/lib/api";
import { requireAdminPermission } from "@/lib/admin-permissions";
import { tutorStatusChangeSchema } from "@/lib/validation/tutor";
import { reinstateTutorProfile } from "@/server/services/people-service";

export const dynamic = "force-dynamic";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    assertSameOrigin(request);
    const admin = await requireAdminPermission("tutors.review");
    const { reason } = tutorStatusChangeSchema.parse(await readJson(request));
    return jsonOk(await reinstateTutorProfile(admin.id, id, reason));
  } catch (error) {
    return handleApiError(error);
  }
}
