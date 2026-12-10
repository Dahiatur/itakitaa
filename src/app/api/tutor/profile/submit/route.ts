import { ApiError, assertSameOrigin, handleApiError, jsonOk } from "@/lib/api";
import { requireVerifiedUser } from "@/lib/current-user";
import { checkRateLimit } from "@/lib/rate-limit";
import { submitTutorProfile } from "@/server/services/tutor-service";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);

    const user = await requireVerifiedUser();
    if (user.role !== "TUTOR") {
      throw new ApiError(
        "FORBIDDEN",
        "Only tutor accounts can submit a tutor profile.",
        403,
      );
    }

    const rate = checkRateLimit(`tutor-submit:${user.id}`, 10, 60 * 60 * 1000);
    if (!rate.allowed) {
      return handleApiError(
        new ApiError(
          "RATE_LIMITED",
          "You've submitted a few times already. Please give our team a moment to review.",
          429,
        ),
      );
    }

    const profile = await submitTutorProfile(user.id);

    return jsonOk({
      profile: { id: profile.id, status: profile.status },
      message:
        "Sent! We'll read your profile and email you as soon as we're done.",
    });
  } catch (error) {
    return handleApiError(error);
  }
}
