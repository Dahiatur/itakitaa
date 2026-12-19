import {
  assertSameOrigin,
  handleApiError,
  jsonOk,
  readJson,
} from "@/lib/api";
import { requireAdminPermission } from "@/lib/admin-permissions";
import { rejectPaymentSchema } from "@/lib/validation/payment";
import { rejectPayment } from "@/server/services/payment-service";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    assertSameOrigin(request);
    const admin = await requireAdminPermission("payments.manage");

    const input = rejectPaymentSchema.parse(await readJson(request));
    const result = await rejectPayment(admin.id, id, input);

    return jsonOk({
      ...result,
      message:
        result.status === "REFUND_PENDING"
          ? `Payment rejected and a ৳${result.refundAmount} refund task created.`
          : "Payment rejected. No money was recorded, so no refund is due.",
    });
  } catch (error) {
    return handleApiError(error);
  }
}
