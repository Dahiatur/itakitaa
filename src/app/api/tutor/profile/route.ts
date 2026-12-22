import { ApiError, assertSameOrigin, handleApiError, jsonOk, readJson } from "@/lib/api";
import { requireVerifiedUser } from "@/lib/current-user";
import { checkRateLimit } from "@/lib/rate-limit";
import { tutorProfileSchema } from "@/lib/validation/tutor";
import { submitTutorEdit } from "@/server/services/tutor-edit-service";
import {
  getTutorProfileByUserId,
  saveTutorProfile,
} from "@/server/services/tutor-service";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);

    const user = await requireVerifiedUser();
    if (user.role !== "TUTOR") {
      throw new ApiError(
        "FORBIDDEN",
        "Only tutor accounts can build a tutor profile.",
        403,
      );
    }

    const rate = checkRateLimit(`tutor-save:${user.id}`, 60, 60 * 60 * 1000);
    if (!rate.allowed) {
      return handleApiError(
        new ApiError(
          "RATE_LIMITED",
          "That's a lot of saves. Please take a breath and try again in a few minutes.",
          429,
        ),
      );
    }

    const body = await readJson(request);
    const input = tutorProfileSchema.parse(body);
    // Approved tutors don't write to the live profile: an admin reviews first (D084).
    const current = await getTutorProfileByUserId(user.id);
    if (current?.status === "APPROVED") {
      const { outcome } = await submitTutorEdit(user.id, input);
      return jsonOk({
        profile: { id: current.id, slug: current.slug, status: current.status },
        outcome,
      });
    }

    const profile = await saveTutorProfile(user.id, input);

    return jsonOk({
      profile: {
        id: profile.id,
        slug: profile.slug,
        status: profile.status,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
