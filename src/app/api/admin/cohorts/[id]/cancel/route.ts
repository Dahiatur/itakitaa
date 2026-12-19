import {
  assertSameOrigin,
  handleApiError,
  jsonOk,
  readJson,
} from "@/lib/api";
import { requireAdminPermission } from "@/lib/admin-permissions";
import { cancelCohortSchema } from "@/lib/validation/cohort";
import { cancelCohort } from "@/server/services/cohort-service";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    assertSameOrigin(request);
    const admin = await requireAdminPermission("cohorts.manage");

    const input = cancelCohortSchema.parse(await readJson(request));
    const result = await cancelCohort(admin.id, id, input);

    const message =
      result.failed.length > 0
        ? `Class cancelled, but ${result.failed.length} seat${result.failed.length === 1 ? "" : "s"} could not be refunded yet. Run cancel again to retry.`
        : `Class cancelled. ${result.bookingsCancelled} refund${result.bookingsCancelled === 1 ? " is" : "s are"} waiting in the refund queue.`;

    return jsonOk({ ...result, message });
  } catch (error) {
    return handleApiError(error);
  }
}
