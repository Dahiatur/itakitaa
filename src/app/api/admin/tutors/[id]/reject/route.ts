import {
  assertSameOrigin,
  handleApiError,
  jsonOk,
  readJson,
} from "@/lib/api";
import { requireAdminPermission } from "@/lib/admin-permissions";
import { tutorRejectionSchema } from "@/lib/validation/tutor";
import { rejectTutor } from "@/server/services/tutor-service";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    assertSameOrigin(request);
    const admin = await requireAdminPermission("tutors.review");

    const body = await readJson(request);
    const { reason, templateKey } = tutorRejectionSchema.parse(body);

    const result = await rejectTutor(admin.id, id, reason, undefined, { templateKey });

    return jsonOk({
      ...result,
      message: `We sent ${result.name} your note. They can fix it and resubmit.`,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
