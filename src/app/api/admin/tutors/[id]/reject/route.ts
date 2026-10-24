import {
  assertSameOrigin,
  handleApiError,
  jsonOk,
  readJson,
} from "@/lib/api";
import { requireAdmin } from "@/lib/current-user";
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
    const admin = await requireAdmin();

    const body = await readJson(request);
    const { reason } = tutorRejectionSchema.parse(body);

    const result = await rejectTutor(admin.id, id, reason);

    return jsonOk({
      ...result,
      message: `We sent ${result.name} your note. They can fix it and resubmit.`,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
