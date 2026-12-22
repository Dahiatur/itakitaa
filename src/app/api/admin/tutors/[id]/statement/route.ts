import { ApiError, handleApiError } from "@/lib/api";
import { requireAdminPermission } from "@/lib/admin-permissions";
import { csvResponse, toCsv } from "@/lib/csv";
import { prisma } from "@/lib/db";
import { slugify } from "@/lib/slug";
import {
  TUTOR_STATEMENT_HEADER,
  formatRangeParam,
  parseFinanceRange,
  rangeLastDay,
  tutorStatementRows,
} from "@/server/services/finance-service";

export const dynamic = "force-dynamic";

/** What one tutor earned and was paid in a period, if they ask (D081). */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    const admin = await requireAdminPermission("finance.view");
    const tutor = await prisma.tutorProfile.findUnique({
      where: { id },
      select: { id: true, user: { select: { name: true } } },
    });
    if (!tutor) throw new ApiError("TUTOR_NOT_FOUND", "We couldn't find that tutor.", 404);
    const url = new URL(request.url);
    const range = parseFinanceRange({
      from: url.searchParams.get("from") ?? undefined,
      to: url.searchParams.get("to") ?? undefined,
      group: "month",
    });
    const rows = await tutorStatementRows(tutor.id, range);
    const from = formatRangeParam(range.from);
    const to = formatRangeParam(rangeLastDay(range));
    await prisma.auditLog.create({
      data: {
        actorId: admin.id,
        action: "FINANCE_EXPORT",
        entityType: "TutorProfile",
        entityId: tutor.id,
        metadata: { file: "tutor-statement", from, to, rows: rows.length },
      },
    });
    return csvResponse(
      `itakitaa-statement-${slugify(tutor.user.name) || "tutor"}-${from}-to-${to}.csv`,
      toCsv(TUTOR_STATEMENT_HEADER, rows),
    );
  } catch (error) {
    return handleApiError(error);
  }
}
