import {
  ApiError,
  assertSameOrigin,
  handleApiError,
  jsonOk,
  readJson,
} from "@/lib/api";
import { requireVerifiedUser } from "@/lib/current-user";
import { checkRateLimit } from "@/lib/rate-limit";
import { chatReportSchema } from "@/lib/validation/chat";
import { createChatReport } from "@/server/services/chat-service";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    assertSameOrigin(request);

    const user = await requireVerifiedUser();
    const rate = checkRateLimit(`chat-report:${user.id}`, 5, 60 * 60 * 1000);
    if (!rate.allowed) {
      throw new ApiError(
        "RATE_LIMITED",
        "You've sent a few reports already. Please wait before sending another.",
        429,
      );
    }

    const input = chatReportSchema.parse(await readJson(request));
    const report = await createChatReport({
      bookingId: id,
      reporterId: user.id,
      category: input.category,
      details: input.details,
    });

    return jsonOk(
      {
        reportId: report.id,
        message:
          "Report sent. A human on our team will read this chat and follow up. We won't tell the other person who reported it.",
      },
      201,
    );
  } catch (error) {
    return handleApiError(error);
  }
}
