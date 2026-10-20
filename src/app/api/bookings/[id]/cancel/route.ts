import { assertSameOrigin, handleApiError, jsonOk } from "@/lib/api";
import { requireVerifiedUser } from "@/lib/current-user";
import { cancelUnpaidBooking } from "@/server/services/booking-service";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: { id: string } },
) {
  try {
    assertSameOrigin(request);

    const user = await requireVerifiedUser();
    const result = await cancelUnpaidBooking(params.id, user.id);

    return jsonOk({ booking: result });
  } catch (error) {
    return handleApiError(error);
  }
}
