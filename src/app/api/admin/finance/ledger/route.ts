import { handleApiError } from "@/lib/api";
import { requireAdminPermission } from "@/lib/admin-permissions";
import { csvResponse, toCsv } from "@/lib/csv";
import { prisma } from "@/lib/db";
import {
  LEDGER_HEADER,
  formatRangeParam,
  ledgerRows,
  parseFinanceRange,
  rangeLastDay,
} from "@/server/services/finance-service";

export const dynamic = "force-dynamic";

/** Every taka that moved in the range, for the accountant (D081). */
export async function GET(request: Request) {
  try {
    const admin = await requireAdminPermission("finance.view");
    const url = new URL(request.url);
    const range = parseFinanceRange({
      from: url.searchParams.get("from") ?? undefined,
      to: url.searchParams.get("to") ?? undefined,
    });
    const rows = await ledgerRows(range);
    const from = formatRangeParam(range.from);
    const to = formatRangeParam(rangeLastDay(range));
    await prisma.auditLog.create({
      data: {
        actorId: admin.id,
        action: "FINANCE_EXPORT",
        entityType: "Finance",
        metadata: { file: "ledger", from, to, rows: rows.length },
      },
    });
    return csvResponse(`itakitaa-ledger-${from}-to-${to}.csv`, toCsv(LEDGER_HEADER, rows));
  } catch (error) {
    return handleApiError(error);
  }
}
