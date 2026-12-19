import {
  assertSameOrigin,
  handleApiError,
  jsonOk,
  readJson,
} from "@/lib/api";
import { requireAdminPermission } from "@/lib/admin-permissions";
import { cohortTutorNoShowSchema } from "@/lib/validation/payment";
import { markCohortTutorNoShow } from "@/server/services/no-show-service";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    assertSameOrigin(request);
    const admin = await requireAdminPermission("cohorts.manage");

    const input = cohortTutorNoShowSchema.parse(await readJson(request));
    const result = await markCohortTutorNoShow(admin.id, id, input);

    const skipped =
      result.seatsSkipped > 0
        ? ` ${result.seatsSkipped} seat${result.seatsSkipped === 1 ? "" : "s"} changed meanwhile and ${result.seatsSkipped === 1 ? "was" : "were"} skipped; open ${result.seatsSkipped === 1 ? "it" : "them"} from the class page.`
        : "";
    return jsonOk({
      ...result,
      message: `Tutor no-show recorded for ${result.seatsRefunded} seat${result.seatsRefunded === 1 ? "" : "s"}. ৳${result.refundTotal} in refunds is waiting in the refund queue.${skipped}`,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
