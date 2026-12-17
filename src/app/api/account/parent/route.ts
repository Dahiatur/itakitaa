import {
  ApiError,
  assertSameOrigin,
  handleApiError,
  jsonOk,
  readJson,
} from "@/lib/api";
import { requireVerifiedUser } from "@/lib/current-user";
import { checkRateLimit } from "@/lib/rate-limit";
import { parentContactSchema } from "@/lib/validation/notes";
import {
  removeParentContact,
  setParentContact,
} from "@/server/services/session-note-service";

export const dynamic = "force-dynamic";

/** Add or change the parent who gets session notes (D069). */
export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireVerifiedUser();
    const rate = checkRateLimit(`parent-contact:${user.id}`, 10, 60 * 60 * 1000);
    if (!rate.allowed) {
      throw new ApiError("RATE_LIMITED", "Please wait a while before trying again.", 429);
    }
    const input = parentContactSchema.parse(await readJson(request));
    const result = await setParentContact(user.id, input);
    return jsonOk({
      ...result,
      message:
        result.status === "already_confirmed"
          ? "Saved. They're already confirmed, so notes keep coming."
          : `We've emailed ${input.email}. Notes start once they press the button in that email.`,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireVerifiedUser();
    await removeParentContact(user.id);
    return jsonOk({ message: "Removed. They won't get any more notes." });
  } catch (error) {
    return handleApiError(error);
  }
}
