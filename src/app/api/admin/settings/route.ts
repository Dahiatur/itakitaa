import {
  assertSameOrigin,
  handleApiError,
  jsonOk,
  readJson,
} from "@/lib/api";
import { requireAdmin } from "@/lib/current-user";
import { cohortMaxSeatsSchema } from "@/lib/validation/cohort";
import { setCohortMaxSeats } from "@/server/services/settings-service";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const admin = await requireAdmin();
    const input = cohortMaxSeatsSchema.parse(await readJson(request));
    const maxSeats = await setCohortMaxSeats(admin.id, input.maxSeats);
    return jsonOk({ maxSeats, message: `Saved. New classes can have up to ${maxSeats} seats.` });
  } catch (error) {
    return handleApiError(error);
  }
}
