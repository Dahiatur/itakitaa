import { NextResponse } from "next/server";
import {
  ApiError,
  getClientIp,
  handleApiError,
} from "@/lib/api";
import { requireVerifiedUser } from "@/lib/current-user";
import { checkRateLimit } from "@/lib/rate-limit";
import { hashToken } from "@/lib/tokens";
import { recordJoinClick } from "@/server/services/join-service";

export const dynamic = "force-dynamic";

/**
 * Records each Meet-link click before sending the participant to the saved
 * meeting URL. A click is evidence that the link was opened, not proof of
 * attendance.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const bookingPath = `/bookings/${id}`;

  try {
    const user = await requireVerifiedUser();

    // Reopening the same Meet link stays easy; a scripted loop does not.
    const rate = checkRateLimit(`booking-join:${user.id}`, 30, 10 * 60 * 1000);
    if (!rate.allowed) {
      throw new ApiError(
        "RATE_LIMITED",
        "You've opened this meeting link many times just now. Please wait a moment.",
        429,
      );
    }

    const result = await recordJoinClick({
      userId: user.id,
      bookingId: id,
      ipHash: hashToken(getClientIp(request)),
      userAgent: request.headers.get("user-agent"),
    });

    if (!result.meetLink) {
      return NextResponse.redirect(new URL(bookingPath, request.url));
    }

    return NextResponse.redirect(result.meetLink);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      return NextResponse.redirect(
        new URL(
          `/login?callbackUrl=${encodeURIComponent(bookingPath)}`,
          request.url,
        ),
      );
    }

    return handleApiError(error);
  }
}
