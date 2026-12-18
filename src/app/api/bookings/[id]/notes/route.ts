import {
  ApiError,
  assertSameOrigin,
  handleApiError,
  jsonOk,
  readJson,
} from "@/lib/api";
import { requireVerifiedUser } from "@/lib/current-user";
import { checkRateLimit } from "@/lib/rate-limit";
import { sessionNoteSchema } from "@/lib/validation/notes";
import { saveSessionNote } from "@/server/services/session-note-service";

export const dynamic = "force-dynamic";

/** The tutor writes or updates the session note (D069). */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    assertSameOrigin(request);
    const user = await requireVerifiedUser();
    const rate = checkRateLimit(`session-note:${user.id}`, 30, 60 * 60 * 1000);
    if (!rate.allowed) {
      throw new ApiError("RATE_LIMITED", "That's a lot of saves. Please try again in a while.", 429);
    }
    const input = sessionNoteSchema.parse(await readJson(request));
    const result = await saveSessionNote(user.id, id, input);
    return jsonOk({
      ...result,
      message: result.created
        ? result.savedFor > 1
          ? `Notes saved and sent to all ${result.savedFor} students.`
          : "Notes saved and sent to your student."
        : "Notes updated. Nobody gets a second email for an edit.",
    });
  } catch (error) {
    return handleApiError(error);
  }
}
