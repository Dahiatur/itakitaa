import { assertSameOrigin, handleApiError, jsonOk, readJson } from "@/lib/api";
import { requireAdminPermission } from "@/lib/admin-permissions";
import { markTransferSentSchema } from "@/lib/validation/payout";
import { markTransferSent } from "@/server/services/payout-batch-service";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    assertSameOrigin(request);
    const admin = await requireAdminPermission("payouts.manage");
    const input = markTransferSentSchema.parse(await readJson(request));
    const result = await markTransferSent(admin.id, id, input);
    return jsonOk({
      ...result,
      message: `Marked ৳${result.amount} sent. The tutor has been emailed.`,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
