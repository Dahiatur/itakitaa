import { ApiError, assertSameOrigin, handleApiError, jsonOk } from "@/lib/api";
import { requireVerifiedUser } from "@/lib/current-user";
import { checkRateLimit } from "@/lib/rate-limit";
import { storeLocalUpload } from "@/server/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);

    const user = await requireVerifiedUser();
    if (user.role !== "TUTOR") {
      throw new ApiError(
        "FORBIDDEN",
        "Only tutor accounts can upload profile media.",
        403,
      );
    }

    const rate = checkRateLimit(
      `tutor-upload-local:${user.id}`,
      40,
      60 * 60 * 1000,
    );
    if (!rate.allowed) {
      return handleApiError(
        new ApiError(
          "RATE_LIMITED",
          "Too many uploads in a short time. Please wait a few minutes and try again.",
          429,
        ),
      );
    }

    const form = await request.formData();
    const key = String(form.get("key") || "");
    const file = form.get("file");

    if (!key || !(file instanceof File)) {
      throw new ApiError(
        "INVALID_UPLOAD",
        "We didn't receive that file. Please choose it again.",
        400,
      );
    }

    const data = Buffer.from(await file.arrayBuffer());
    const saved = await storeLocalUpload({
      userId: user.id,
      key,
      contentType: file.type,
      data,
    });

    return jsonOk(saved);
  } catch (error) {
    return handleApiError(error);
  }
}
