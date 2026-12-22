import { ApiError, handleApiError } from "@/lib/api";
import { requireAdminPermission } from "@/lib/admin-permissions";
import { csvResponse, toCsv } from "@/lib/csv";
import { prisma } from "@/lib/db";
import { BATCH_HEADER, batchRows, formatRangeParam } from "@/server/services/finance-service";

export const dynamic = "force-dynamic";

/** One line per tutor in a weekly batch (D081). */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    const admin = await requireAdminPermission("payouts.manage");
    const batch = await prisma.payoutBatch.findUnique({ where: { id }, select: { cutoffAt: true } });
    if (!batch) throw new ApiError("BATCH_NOT_FOUND", "We couldn't find that batch.", 404);
    const rows = await batchRows(id);
    await prisma.auditLog.create({
      data: {
        actorId: admin.id,
        action: "FINANCE_EXPORT",
        entityType: "PayoutBatch",
        entityId: id,
        metadata: { file: "batch", rows: rows.length },
      },
    });
    return csvResponse(
      `itakitaa-payouts-${formatRangeParam(batch.cutoffAt)}.csv`,
      toCsv(BATCH_HEADER, rows),
    );
  } catch (error) {
    return handleApiError(error);
  }
}
