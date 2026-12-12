import { assertSameOrigin, handleApiError, jsonOk, readJson } from "@/lib/api";
import { requireAdminPermission } from "@/lib/admin-permissions";
import { statementConfirmSchema } from "@/lib/validation/payment";
import { confirmStatementMatches } from "@/server/services/statement-service";

export const dynamic = "force-dynamic";

/** Confirms the payments a bKash statement fully backs (D061). */
export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const admin = await requireAdminPermission("payments.manage");
    const input = statementConfirmSchema.parse(await readJson(request));
    const result = await confirmStatementMatches(admin.id, {
      text: input.csv,
      override: input.override,
      paymentIds: input.paymentIds,
    });
    const n = result.confirmed.length;
    return jsonOk({
      ...result,
      message:
        n === 0
          ? "Nothing was confirmed. See the notes below."
          : `${n} payment${n === 1 ? "" : "s"} confirmed. Students and tutors were emailed.`,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
