import {
  assertSameOrigin,
  handleApiError,
  jsonOk,
  readJson,
} from "@/lib/api";
import { requireAdmin } from "@/lib/current-user";
import { confirmPaymentSchema } from "@/lib/validation/payment";
import { confirmPayment } from "@/server/services/payment-service";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    assertSameOrigin(request);
    const admin = await requireAdmin();

    const body = await readJson(request).catch(() => ({}));
    confirmPaymentSchema.parse(body);

    const result = await confirmPayment(admin.id, id);

    return jsonOk({
      ...result,
      message: result.alreadyConfirmed
        ? "This payment was already confirmed. Nothing changed."
        : "Payment confirmed. The Meet link is now visible and both parties have been emailed.",
    });
  } catch (error) {
    return handleApiError(error);
  }
}
