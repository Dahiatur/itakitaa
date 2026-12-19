import {
  assertSameOrigin,
  handleApiError,
  jsonOk,
  readJson,
} from "@/lib/api";
import { requireAdminPermission } from "@/lib/admin-permissions";
import { markRefundPaidSchema } from "@/lib/validation/payment";
import { markRefundPaid } from "@/server/services/payment-service";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    assertSameOrigin(request);
    const admin = await requireAdminPermission("refunds.manage");

    const input = markRefundPaidSchema.parse(await readJson(request));
    const result = await markRefundPaid(admin.id, id, input);

    return jsonOk({
      ...result,
      message: "Refund marked paid. The student has been emailed.",
    });
  } catch (error) {
    return handleApiError(error);
  }
}
