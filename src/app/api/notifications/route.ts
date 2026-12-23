import { handleApiError, jsonOk } from "@/lib/api";
import { requireUser } from "@/lib/current-user";
import { readNotifications } from "@/server/services/notification-service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await requireUser();
    return jsonOk(await readNotifications(user));
  } catch (error) {
    return handleApiError(error);
  }
}
