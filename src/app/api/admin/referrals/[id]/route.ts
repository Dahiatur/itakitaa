import { assertSameOrigin, handleApiError, jsonOk, readJson } from "@/lib/api";
import { requireAdminPermission } from "@/lib/admin-permissions";
import { referralReviewSchema } from "@/lib/validation/referral";
import { reviewReferral } from "@/server/services/referral-service";

export const dynamic = "force-dynamic";

/** Approve a held referral reward or void a referral (D070). Audited. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    assertSameOrigin(request);
    const admin = await requireAdminPermission("payments.manage");
    const input = referralReviewSchema.parse(await readJson(request));
    return jsonOk(await reviewReferral(admin.id, id, input));
  } catch (error) {
    return handleApiError(error);
  }
}
