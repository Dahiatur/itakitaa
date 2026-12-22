import { assertSameOrigin, handleApiError, jsonOk, readJson } from "@/lib/api";
import { requireAdminPermission } from "@/lib/admin-permissions";
import { markTransferFailedSchema } from "@/lib/validation/payout";
import { markTransferFailed } from "@/server/services/payout-batch-service";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    assertSameOrigin(request);
    const admin = await requireAdminPermission("payouts.manage");
    const input = markTransferFailedSchema.parse(await readJson(request));
    const result = await markTransferFailed(admin.id, id, input);
    return jsonOk({
      ...result,
      message: "Marked as not sent. These payouts wait for next week's batch.",
    });
  } catch (error) {
    return handleApiError(error);
  }
}
