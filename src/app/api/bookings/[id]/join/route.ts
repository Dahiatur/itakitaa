import { NextResponse } from "next/server";
import {
  ApiError,
  getClientIp,
  handleApiError,
} from "@/lib/api";
import { requireVerifiedUser } from "@/lib/current-user";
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
  { params }: { params: { id: string } },
) {
  const bookingPath = `/bookings/${params.id}`;

  try {
    const user = await requireVerifiedUser();
    const result = await recordJoinClick({
      userId: user.id,
      bookingId: params.id,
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
