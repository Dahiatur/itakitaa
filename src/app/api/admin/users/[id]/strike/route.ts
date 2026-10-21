import {
  assertSameOrigin,
  handleApiError,
  jsonOk,
  readJson,
} from "@/lib/api";
import { requireAdmin } from "@/lib/current-user";
import { issueStrikeSchema } from "@/lib/validation/review";
import { issueStrike } from "@/server/services/moderation-service";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: { id: string } },
) {
  try {
    assertSameOrigin(request);
    const admin = await requireAdmin();
    const input = issueStrikeSchema.parse(await readJson(request));
    const result = await issueStrike(admin.id, params.id, input);

    return jsonOk(result);
  } catch (error) {
    return handleApiError(error);
  }
}
