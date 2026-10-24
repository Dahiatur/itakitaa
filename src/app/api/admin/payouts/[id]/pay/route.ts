import {
  assertSameOrigin,
  handleApiError,
  jsonOk,
  readJson,
} from "@/lib/api";
import { requireAdmin } from "@/lib/current-user";
import { markPayoutPaidSchema } from "@/lib/validation/payment";
import { markPayoutPaid } from "@/server/services/payment-service";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    assertSameOrigin(request);
    const admin = await requireAdmin();

    const input = markPayoutPaidSchema.parse(await readJson(request));
    const result = await markPayoutPaid(admin.id, id, input);

    return jsonOk({
      ...result,
      message: "Payout marked paid. The tutor has been emailed.",
    });
  } catch (error) {
    return handleApiError(error);
  }
}
