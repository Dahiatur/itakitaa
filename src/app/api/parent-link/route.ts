import { z } from "zod";
import {
  ApiError,
  assertSameOrigin,
  getClientIp,
  handleApiError,
  jsonOk,
  readJson,
} from "@/lib/api";
import { checkRateLimit } from "@/lib/rate-limit";
import { applyParentLink } from "@/server/services/session-note-service";

export const dynamic = "force-dynamic";

const bodySchema = z.object({ token: z.string().min(10).max(600) });

/**
 * A parent confirms or stops session-note emails from the link we sent (D069).
 * A button press rather than the link itself, so mail scanners that open links
 * can't confirm or unsubscribe on anyone's behalf.
 */
export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const rate = checkRateLimit(`parent-link:${getClientIp(request)}`, 20, 60 * 60 * 1000);
    if (!rate.allowed) {
      throw new ApiError("RATE_LIMITED", "Please try again in a little while.", 429);
    }
    const { token } = bodySchema.parse(await readJson(request));
    const result = await applyParentLink(token);
    return jsonOk({
      result,
      message:
        result === "confirmed"
          ? "Done. You'll get a short note after each session."
          : "Done. We won't send you any more session notes.",
    });
  } catch (error) {
    return handleApiError(error);
  }
}
