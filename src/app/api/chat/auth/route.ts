import { NextResponse } from "next/server";
import {
  ApiError,
  assertSameOrigin,
  handleApiError,
  jsonError,
} from "@/lib/api";
import { requireVerifiedUser } from "@/lib/current-user";
import { checkRateLimit } from "@/lib/rate-limit";
import { authorizeChatChannel } from "@/lib/realtime/pusher-server";
import { getChatParticipantView } from "@/server/services/chat-service";

export const dynamic = "force-dynamic";

const CHANNEL_PATTERN = /^private-booking-([A-Za-z0-9_-]{10,64})$/;

async function readAuthBody(
  request: Request,
): Promise<{ socketId: string; channelName: string }> {
  const contentType = request.headers.get("content-type") ?? "";
  let body: Record<string, unknown>;

  if (contentType.includes("application/json")) {
    const parsed = await request.json().catch(() => null);
    body = parsed && typeof parsed === "object" ? parsed : {};
  } else {
    const form = new URLSearchParams(await request.text());
    body = Object.fromEntries(form.entries());
  }

  const socketId = typeof body.socket_id === "string" ? body.socket_id : "";
  const channelName =
    typeof body.channel_name === "string" ? body.channel_name : "";

  if (!socketId || !channelName) {
    throw new ApiError(
      "BAD_CHANNEL_AUTH",
      "We couldn't verify that chat connection.",
      400,
    );
  }

  return { socketId, channelName };
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);

    const user = await requireVerifiedUser();

    const rate = checkRateLimit(`chat-auth:${user.id}`, 60, 60_000);
    if (!rate.allowed) {
      return jsonError(
        "RATE_LIMITED",
        "That chat connection is reconnecting too quickly. Give it a moment and refresh.",
        429,
      );
    }

    const { socketId, channelName } = await readAuthBody(request);

    const match = channelName.match(CHANNEL_PATTERN);
    if (!match) {
      throw new ApiError(
        "BAD_CHANNEL",
        "That chat channel isn't available.",
        403,
      );
    }

    const view = await getChatParticipantView(match[1], user.id);
    if (!view || !view.access.readable) {
      throw new ApiError(
        "FORBIDDEN",
        "You don't have access to this chat.",
        403,
      );
    }

    const auth = authorizeChatChannel({ socketId, channelName });
    if (!auth) {
      throw new ApiError(
        "REALTIME_UNAVAILABLE",
        "Live chat isn't configured. Messages will still refresh every few seconds.",
        503,
      );
    }

    return NextResponse.json(auth);
  } catch (error) {
    return handleApiError(error);
  }
}
