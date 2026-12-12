import { assertSameOrigin, handleApiError, jsonOk, readJson } from "@/lib/api";
import { requireAdminPermission } from "@/lib/admin-permissions";
import { statementMatchSchema } from "@/lib/validation/payment";
import { matchStatementForAdmin } from "@/server/services/statement-service";

export const dynamic = "force-dynamic";

/** Lines a bKash statement up with waiting payments. Reads only (D061). */
export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    await requireAdminPermission("payments.manage");
    const input = statementMatchSchema.parse(await readJson(request));
    const result = await matchStatementForAdmin(input.csv, input.override);
    return jsonOk({ result });
  } catch (error) {
    return handleApiError(error);
  }
}
