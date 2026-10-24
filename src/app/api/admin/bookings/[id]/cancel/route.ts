import {
  assertSameOrigin,
  handleApiError,
  jsonOk,
  readJson,
} from "@/lib/api";
import { requireAdmin } from "@/lib/current-user";
import { adminCancelBookingSchema } from "@/lib/validation/payment";
import { cancelConfirmedBooking } from "@/server/services/payment-service";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    assertSameOrigin(request);
    const admin = await requireAdmin();

    const input = adminCancelBookingSchema.parse(await readJson(request));
    const result = await cancelConfirmedBooking(
      admin.id,
      id,
      input.cancelledBy,
      { note: input.note },
    );

    return jsonOk({
      ...result,
      message: "Booking cancelled and the money rows were created.",
    });
  } catch (error) {
    return handleApiError(error);
  }
}
