import { ApiError, assertSameOrigin, handleApiError, jsonOk, readJson } from "@/lib/api";
import { requireVerifiedUser } from "@/lib/current-user";
import { checkRateLimit } from "@/lib/rate-limit";
import { createUploadTicket } from "@/server/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type PresignBody = {
  kind?: string;
  contentType?: string;
  size?: number;
};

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
      `tutor-upload:${user.id}`,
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

    const body = (await readJson(request)) as PresignBody;
    if (body.kind !== "photo" && body.kind !== "video") {
      throw new ApiError(
        "INVALID_UPLOAD_KIND",
        "Choose whether you're uploading a photo or a demo video.",
        400,
      );
    }

    const ticket = await createUploadTicket({
      userId: user.id,
      kind: body.kind,
      contentType: String(body.contentType || ""),
      size: Number(body.size || 0),
    });

    return jsonOk(ticket);
  } catch (error) {
    return handleApiError(error);
  }
}
