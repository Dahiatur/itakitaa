import {
  ApiError,
  assertSameOrigin,
  handleApiError,
  jsonOk,
  readJson,
} from "@/lib/api";
import { requireVerifiedUser } from "@/lib/current-user";
import { checkRateLimit } from "@/lib/rate-limit";
import { disputeStatementSchema } from "@/lib/validation/completion";
import { addDisputeStatement } from "@/server/services/dispute-service";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    assertSameOrigin(request);

    const user = await requireVerifiedUser();
    const rate = checkRateLimit(
      `dispute-statement:${user.id}`,
      10,
      60 * 60 * 1000,
    );
    if (!rate.allowed) {
      throw new ApiError(
        "RATE_LIMITED",
        "That's a lot of messages in a short time. Please wait a little before sending more.",
        429,
      );
    }

    const input = disputeStatementSchema.parse(await readJson(request));
    const result = await addDisputeStatement(user.id, id, input);
    return jsonOk(
      { ...result, message: "Thanks. Our team will read this before deciding." },
      201,
    );
  } catch (error) {
    return handleApiError(error);
  }
}
