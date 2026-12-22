import {
  assertSameOrigin,
  getClientIp,
  handleApiError,
  jsonError,
  jsonOk,
  readJson,
} from "@/lib/api";
import { checkRateLimit } from "@/lib/rate-limit";
import { acceptAdminInviteSchema } from "@/lib/validation/admin";
import { acceptAdminInvite } from "@/server/services/admin-team-service";

export const dynamic = "force-dynamic";

/** Creates the invited admin's account (D082). Public: the link is the proof. */
export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const rate = checkRateLimit(`team-invite:${getClientIp(request)}`, 10, 60 * 60 * 1000);
    if (!rate.allowed) {
      return jsonError("RATE_LIMITED", "Too many tries. Please wait a while and try again.", 429);
    }
    const input = acceptAdminInviteSchema.parse(await readJson(request));
    return jsonOk(await acceptAdminInvite(input));
  } catch (error) {
    return handleApiError(error);
  }
}
