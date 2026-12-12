import { assertSameOrigin, handleApiError, jsonOk, readJson } from "@/lib/api";
import { requireAdminPermission } from "@/lib/admin-permissions";
import { adminNoteSchema } from "@/lib/validation/admin";
import { addAdminNote } from "@/server/services/people-service";

export const dynamic = "force-dynamic";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    assertSameOrigin(request);
    const admin = await requireAdminPermission("users.manage");
    const { body } = adminNoteSchema.parse(await readJson(request));
    return jsonOk(await addAdminNote(admin.id, id, body));
  } catch (error) {
    return handleApiError(error);
  }
}
