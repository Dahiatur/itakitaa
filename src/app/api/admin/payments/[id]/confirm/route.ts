import {
  assertSameOrigin,
  handleApiError,
  jsonOk,
  readJson,
} from "@/lib/api";
import { requireAdminPermission } from "@/lib/admin-permissions";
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
    const admin = await requireAdminPermission("payments.manage");

    const body = await readJson(request).catch(() => ({}));
    const input = confirmPaymentSchema.parse(body);

    const result = await confirmPayment(admin.id, id, {
      allowDuplicateTrxId: input.acknowledgeDuplicate === true,
      allowRestrictedTutor: input.acknowledgeRestrictedTutor === true,
    });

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
