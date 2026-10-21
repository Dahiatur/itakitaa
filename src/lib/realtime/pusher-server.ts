import Pusher from "pusher";
import { getPusherServerConfig } from "@/lib/env";
import { logger } from "@/lib/logger";
import { chatChannelName } from "@/lib/chat";

let client: Pusher | null | undefined;

function getClient(): Pusher | null {
  if (client !== undefined) return client;

  const config = getPusherServerConfig();
  client = config
    ? new Pusher({
        appId: config.appId,
        key: config.key,
        secret: config.secret,
        cluster: config.cluster,
        useTLS: true,
      })
    : null;

  return client;
}

export function isPusherConfigured(): boolean {
  return getClient() !== null;
}

/** Authorizes a private booking channel for a participant. */
export function authorizeChatChannel(input: {
  socketId: string;
  channelName: string;
}) {
  const pusher = getClient();
  if (!pusher) return null;
  return pusher.authorizeChannel(input.socketId, input.channelName);
}

/**
 * Persist first, then trigger. A Pusher outage never fails the message write;
 * the 8-second polling fallback still delivers it.
 */
export async function triggerNewMessage(
  bookingId: string,
  payload: Record<string, unknown>,
): Promise<void> {
  const pusher = getClient();
  if (!pusher) return;

  try {
    await pusher.trigger(
      chatChannelName(bookingId),
      "new-message",
      payload,
    );
  } catch (error) {
    logger.warn("Pusher message trigger failed; polling will catch up", {
      bookingId,
      error: error instanceof Error ? error.message : String(error),
    });
  }
}
