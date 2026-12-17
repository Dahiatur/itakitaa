import {
  ApiError,
  assertSameOrigin,
  handleApiError,
  jsonOk,
  readJson,
} from "@/lib/api";
import { requireVerifiedUser } from "@/lib/current-user";
import { checkRateLimit } from "@/lib/rate-limit";
import { chatMessageSchema } from "@/lib/validation/chat";
import {
  getChatParticipantView,
  listChatMessages,
  sendChatMessage,
} from "@/server/services/chat-service";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    const user = await requireVerifiedUser();
    const view = await getChatParticipantView(id, user.id);

    if (!view) {
      throw new ApiError(
        "BOOKING_NOT_FOUND",
        "We couldn't find that booking.",
        404,
      );
    }
    if (!view.access.readable) {
      throw new ApiError(
        "CHAT_CLOSED",
        "This chat is closed. The transcript is kept privately for safety.",
        410,
      );
    }

    const messages = await listChatMessages(view.booking.id, user.id);

    return jsonOk({
      messages,
      chat: {
        writable: view.access.writable,
        closedAt: view.access.closedAt?.toISOString() ?? null,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    assertSameOrigin(request);

    const user = await requireVerifiedUser();
    const rate = checkRateLimit(`chat:${user.id}`, 20, 60_000);
    if (!rate.allowed) {
      throw new ApiError(
        "RATE_LIMITED",
        "You're sending messages too quickly. Please wait a minute and try again.",
        429,
      );
    }

    const input = chatMessageSchema.parse(await readJson(request));
    const result = await sendChatMessage({
      bookingId: id,
      senderId: user.id,
      content: input.content,
    });

    return jsonOk({ message: result.message }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
