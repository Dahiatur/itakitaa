import {
  assertSameOrigin,
  handleApiError,
  jsonOk,
  readJson,
} from "@/lib/api";
import { requireAdmin } from "@/lib/current-user";
import { resolveDisputeSchema } from "@/lib/validation/admin";
import { resolveDispute } from "@/server/services/dispute-service";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: { id: string } },
) {
  try {
    assertSameOrigin(request);
    const admin = await requireAdmin();
    const input = resolveDisputeSchema.parse(await readJson(request));
    const result = await resolveDispute(admin.id, params.id, input);

    return jsonOk(result);
  } catch (error) {
    return handleApiError(error);
  }
}
