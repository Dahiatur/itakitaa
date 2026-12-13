import {
  ApiError,
  assertSameOrigin,
  handleApiError,
  jsonOk,
  readJson,
} from "@/lib/api";
import { requireUser } from "@/lib/current-user";
import { checkRateLimit } from "@/lib/rate-limit";
import { changePasswordSchema } from "@/lib/validation/auth";
import { changePassword } from "@/server/services/auth-service";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);

    const user = await requireUser();
    const rate = checkRateLimit(
      `change-password:${user.id}`,
      10,
      60 * 60 * 1000,
    );
    if (!rate.allowed) {
      throw new ApiError(
        "RATE_LIMITED",
        "Too many attempts. Please wait a while and try again.",
        429,
      );
    }

    const body = await readJson(request);
    const { currentPassword, newPassword } = changePasswordSchema.parse(body);
    await changePassword(user.id, currentPassword, newPassword);

    return jsonOk({
      message: "Password changed. Please log in again with your new password.",
    });
  } catch (error) {
    return handleApiError(error);
  }
}
