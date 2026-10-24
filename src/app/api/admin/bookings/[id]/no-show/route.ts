import {
  assertSameOrigin,
  handleApiError,
  jsonOk,
  readJson,
} from "@/lib/api";
import { requireAdmin } from "@/lib/current-user";
import { adminNoShowSchema } from "@/lib/validation/payment";
import { markNoShow } from "@/server/services/payment-service";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    assertSameOrigin(request);
    const admin = await requireAdmin();

    const input = adminNoShowSchema.parse(await readJson(request));
    const result = await markNoShow(admin.id, id, input);

    return jsonOk({
      ...result,
      message:
        input.party === "TUTOR"
          ? "Tutor no-show recorded. A 100% + ৳20 goodwill refund and a NO_SHOW strike were created."
          : "Student no-show recorded. The tutor's 50% compensation payout is waiting in the queue.",
    });
  } catch (error) {
    return handleApiError(error);
  }
}
