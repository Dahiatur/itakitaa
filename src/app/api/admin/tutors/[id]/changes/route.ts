import { assertSameOrigin, handleApiError, jsonOk, readJson } from "@/lib/api";
import { requireAdminPermission } from "@/lib/admin-permissions";
import { tutorChangeRequestSchema } from "@/lib/tutor-changes";
import { requestTutorChanges } from "@/server/services/tutor-change-service";

export const dynamic = "force-dynamic";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    assertSameOrigin(request);
    const admin = await requireAdminPermission("tutors.review");
    const input = tutorChangeRequestSchema.parse(await readJson(request));
    const result = await requestTutorChanges(admin.id, id, input);
    return jsonOk({ ...result, message: `Sent to ${result.name}.` });
  } catch (error) {
    return handleApiError(error);
  }
}
