import {
  ApiError,
  assertSameOrigin,
  handleApiError,
  jsonOk,
  readJson,
} from "@/lib/api";
import { requireVerifiedUser } from "@/lib/current-user";
import { checkRateLimit } from "@/lib/rate-limit";
import { submitPaymentSchema } from "@/lib/validation/payment";
import { submitPayment } from "@/server/services/payment-service";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: { id: string } },
) {
  try {
    assertSameOrigin(request);

    const user = await requireVerifiedUser();
    if (user.role !== "STUDENT") {
      throw new ApiError(
        "STUDENT_ONLY",
        "Only student accounts can submit payment for a booking.",
        403,
      );
    }

    const rate = checkRateLimit(
      `payment-submit:${user.id}`,
      5,
      15 * 60 * 1000,
    );
    if (!rate.allowed) {
      throw new ApiError(
        "RATE_LIMITED",
        "That's a few submissions in a row. Please wait a few minutes before trying again.",
        429,
      );
    }

    const body = await readJson(request);
    const input = submitPaymentSchema.parse(body);
    const result = await submitPayment(params.id, user.id, input);

    return jsonOk(result);
  } catch (error) {
    return handleApiError(error);
  }
}
