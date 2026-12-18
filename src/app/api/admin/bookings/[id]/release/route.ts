import { z } from "zod";
import { assertSameOrigin, handleApiError, jsonOk, readJson } from "@/lib/api";
import { requireAdmin } from "@/lib/current-user";
import { releaseHeldBooking } from "@/server/services/completion-service";

export const dynamic = "force-dynamic";

const releaseSchema = z.object({ reason: z.string().trim().max(600) });

/** Releases a class held by the class check after the team checked it (D074). */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    assertSameOrigin(request);
    const admin = await requireAdmin();
    const input = releaseSchema.parse(await readJson(request));
    const result = await releaseHeldBooking(admin.id, id, { note: input.reason });
    return jsonOk({
      ...result,
      message: "Class marked as happened. The tutor's payout is waiting in the payouts queue.",
    });
  } catch (error) {
    return handleApiError(error);
  }
}
