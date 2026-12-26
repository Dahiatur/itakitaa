import {
  assertSameOrigin,
  handleApiError,
  jsonOk,
  readJson,
} from "@/lib/api";
import { requireAdminPermission } from "@/lib/admin-permissions";
import { payNowSchema } from "@/lib/validation/payout";
import { markPayoutPaid } from "@/server/services/payment-service";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    assertSameOrigin(request);
    const admin = await requireAdminPermission("payouts.manage");

    const input = payNowSchema.parse(await readJson(request));
    // Outside the weekly batch (D081): the reason is kept on the payout.
    const result = await markPayoutPaid(admin.id, id, {
      trxId: input.trxId,
      toNumber: input.toNumber,
      overrideHold: input.overrideHold,
      seenHold: input.seenHold,
      note: `Paid outside the weekly batch: ${input.reason}`,
    });

    return jsonOk({
      ...result,
      message: "Payout marked paid. The tutor has been emailed.",
    });
  } catch (error) {
    return handleApiError(error);
  }
}
