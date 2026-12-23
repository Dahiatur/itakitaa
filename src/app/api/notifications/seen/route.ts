import { z } from "zod";
import { assertSameOrigin, handleApiError, jsonOk, readJson } from "@/lib/api";
import { requireUser } from "@/lib/current-user";
import { markNotificationsSeen } from "@/server/services/notification-service";

export const dynamic = "force-dynamic";

const body = z.object({ asOf: z.iso.datetime() });

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireUser();
    const { asOf } = body.parse(await readJson(request));
    await markNotificationsSeen(user.id, new Date(asOf));
    return jsonOk({});
  } catch (error) {
    return handleApiError(error);
  }
}
