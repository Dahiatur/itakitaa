import {
  assertSameOrigin,
  handleApiError,
  jsonOk,
  readJson,
} from "@/lib/api";
import { requireAdminPermission } from "@/lib/admin-permissions";
import { restrictUserSchema } from "@/lib/validation/review";
import { restrictUser } from "@/server/services/moderation-service";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    assertSameOrigin(request);
    const admin = await requireAdminPermission("safety.manage");
    const input = restrictUserSchema.parse(await readJson(request));
    const result = await restrictUser(admin.id, id, input);

    return jsonOk(result);
  } catch (error) {
    return handleApiError(error);
  }
}
