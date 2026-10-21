import {
  assertSameOrigin,
  handleApiError,
  jsonOk,
  readJson,
} from "@/lib/api";
import { requireAdmin } from "@/lib/current-user";
import { restrictUserSchema } from "@/lib/validation/review";
import { restrictUser } from "@/server/services/moderation-service";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: { id: string } },
) {
  try {
    assertSameOrigin(request);
    const admin = await requireAdmin();
    const input = restrictUserSchema.parse(await readJson(request));
    const result = await restrictUser(admin.id, params.id, input);

    return jsonOk(result);
  } catch (error) {
    return handleApiError(error);
  }
}
