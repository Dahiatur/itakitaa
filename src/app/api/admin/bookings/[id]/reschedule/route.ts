import {
  assertSameOrigin,
  handleApiError,
  jsonOk,
  readJson,
} from "@/lib/api";
import { requireAdminPermission } from "@/lib/admin-permissions";
import { rescheduleSchema } from "@/lib/validation/cohort";
import { rescheduleBooking } from "@/server/services/reschedule-service";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    assertSameOrigin(request);
    const admin = await requireAdminPermission("bookings.manage");
    const input = rescheduleSchema.parse(await readJson(request));
    const result = await rescheduleBooking(admin.id, id, input);
    return jsonOk({
      ...result,
      message: "Moved to the new time. Everyone affected has been emailed.",
    });
  } catch (error) {
    return handleApiError(error);
  }
}
