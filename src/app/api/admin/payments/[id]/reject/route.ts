import {
  assertSameOrigin,
  handleApiError,
  jsonOk,
  readJson,
} from "@/lib/api";
import { requireAdmin } from "@/lib/current-user";
import { rejectPaymentSchema } from "@/lib/validation/payment";
import { rejectPayment } from "@/server/services/payment-service";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: { id: string } },
) {
  try {
    assertSameOrigin(request);
    const admin = await requireAdmin();

    const input = rejectPaymentSchema.parse(await readJson(request));
    const result = await rejectPayment(admin.id, params.id, input);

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
