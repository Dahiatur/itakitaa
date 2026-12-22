import { ApiError, assertSameOrigin, handleApiError, jsonOk } from "@/lib/api";
import { requireAdminPermission } from "@/lib/admin-permissions";
import { buildPayoutBatch } from "@/server/services/payout-batch-service";

export const dynamic = "force-dynamic";

/** Build a batch now from every payout waiting so far (D081). */
export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const admin = await requireAdminPermission("payouts.manage");
    const now = new Date();
    const result = await buildPayoutBatch({ now, cutoffAt: now, createdById: admin.id });
    if (!result.built) {
      throw new ApiError(
        "NOTHING_TO_PAY",
        result.held > 0
          ? `Nothing is ready to send. ${result.held} payout${result.held === 1 ? " is" : "s are"} on hold; the reasons are listed below.`
          : "Nothing is waiting to be paid.",
        409,
      );
    }
    return jsonOk({
      ...result,
      message: `Batch ready: ${result.transfers} tutor${result.transfers === 1 ? "" : "s"}, ৳${result.total} in total.`,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
