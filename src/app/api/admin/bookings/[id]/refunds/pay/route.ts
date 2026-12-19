import {
  assertSameOrigin,
  handleApiError,
  jsonOk,
  readJson,
} from "@/lib/api";
import { requireAdminPermission } from "@/lib/admin-permissions";
import { markBookingRefundsPaidSchema } from "@/lib/validation/payment";
import { markBookingRefundsPaid } from "@/server/services/payment-service";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    assertSameOrigin(request);
    const admin = await requireAdminPermission("refunds.manage");

    const input = markBookingRefundsPaidSchema.parse(await readJson(request));
    const result = await markBookingRefundsPaid(admin.id, id, input);

    return jsonOk({
      ...result,
      message: `৳${result.total} recorded as sent. The student has been emailed.`,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
