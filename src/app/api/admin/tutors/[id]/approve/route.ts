import { assertSameOrigin, handleApiError, jsonOk, readJson } from "@/lib/api";
import { requireAdminPermission } from "@/lib/admin-permissions";
import { tutorProfileApprovalSchema } from "@/lib/validation/tutor";
import { approveTutor } from "@/server/services/tutor-service";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    assertSameOrigin(request);
    const admin = await requireAdminPermission("tutors.review");
    const { checks, version } = tutorProfileApprovalSchema.parse(await readJson(request));

    const result = await approveTutor(admin.id, id, undefined, { checks, version });

    return jsonOk({
      ...result,
      message: `${result.name} is approved. We emailed them the good news.`,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
