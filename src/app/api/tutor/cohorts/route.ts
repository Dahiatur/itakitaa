import {
  ApiError,
  assertSameOrigin,
  handleApiError,
  jsonOk,
  readJson,
} from "@/lib/api";
import { requireVerifiedUser } from "@/lib/current-user";
import { checkRateLimit } from "@/lib/rate-limit";
import { createCohortSchema } from "@/lib/validation/cohort";
import { createCohort } from "@/server/services/cohort-service";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);

    const user = await requireVerifiedUser();
    const rate = checkRateLimit(`cohort-create:${user.id}`, 20, 60 * 60 * 1000);
    if (!rate.allowed) {
      throw new ApiError(
        "RATE_LIMITED",
        "That's a lot of new classes in a short time. Please try again in a few minutes.",
        429,
      );
    }

    const input = createCohortSchema.parse(await readJson(request));
    const cohort = await createCohort(user.id, input);

    return jsonOk({ cohort });
  } catch (error) {
    return handleApiError(error);
  }
}
