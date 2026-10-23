import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import type { DbClient } from "@/server/services/payment-queries";

export const AUDIT_PAGE_SIZE = 50;

const auditLogSelect = {
  id: true,
  action: true,
  entityType: true,
  entityId: true,
  metadata: true,
  createdAt: true,
  actor: { select: { id: true, name: true, email: true, role: true } },
} satisfies Prisma.AuditLogSelect;

export type AuditLogRow = Prisma.AuditLogGetPayload<{
  select: typeof auditLogSelect;
}>;

export type AuditFilters = {
  q?: string;
  action?: string;
  entityType?: string;
  entityId?: string;
  page?: number;
};

export type AuditPage = {
  rows: AuditLogRow[];
  total: number;
  page: number;
  pageCount: number;
};

function buildWhere(filters: AuditFilters): Prisma.AuditLogWhereInput {
  const q = filters.q?.trim() ?? "";
  const action = filters.action?.trim() ?? "";
  const entityType = filters.entityType?.trim() ?? "";
  const entityId = filters.entityId?.trim() ?? "";
  const and: Prisma.AuditLogWhereInput[] = [];

  if (action) and.push({ action });
  if (entityType) and.push({ entityType });
  if (entityId) and.push({ entityId });

  if (q) {
    and.push({
      OR: [
        { action: { contains: q, mode: "insensitive" } },
        { entityType: { contains: q, mode: "insensitive" } },
        { entityId: { contains: q, mode: "insensitive" } },
        {
          actor: {
            is: {
              OR: [
                { name: { contains: q, mode: "insensitive" } },
                { email: { contains: q, mode: "insensitive" } },
              ],
            },
          },
        },
      ],
    });
  }

  return and.length > 0 ? { AND: and } : {};
}

export async function listAuditLogs(
  filters: AuditFilters = {},
  client: DbClient = prisma,
): Promise<AuditPage> {
  const page = Math.max(1, Math.trunc(filters.page ?? 1));
  const where = buildWhere(filters);
  const [rows, total] = await Promise.all([
    client.auditLog.findMany({
      where,
      select: auditLogSelect,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * AUDIT_PAGE_SIZE,
      take: AUDIT_PAGE_SIZE,
    }),
    client.auditLog.count({ where }),
  ]);

  return {
    rows,
    total,
    page,
    pageCount: Math.max(1, Math.ceil(total / AUDIT_PAGE_SIZE)),
  };
}

export async function listAuditFilterValues(
  client: DbClient = prisma,
): Promise<{ actions: string[]; entityTypes: string[] }> {
  const [actions, entityTypes] = await Promise.all([
    client.auditLog.findMany({
      distinct: ["action"],
      select: { action: true },
      orderBy: { action: "asc" },
    }),
    client.auditLog.findMany({
      distinct: ["entityType"],
      select: { entityType: true },
      orderBy: { entityType: "asc" },
    }),
  ]);

  return {
    actions: actions.map((row) => row.action),
    entityTypes: entityTypes.map((row) => row.entityType),
  };
}

export async function listAuditForUser(
  userId: string,
  client: DbClient = prisma,
  take = 20,
): Promise<AuditLogRow[]> {
  return client.auditLog.findMany({
    where: {
      OR: [
        { actorId: userId },
        { entityType: "User", entityId: userId },
        { entityType: "Strike", metadata: { path: ["userId"], equals: userId } },
      ],
    },
    select: auditLogSelect,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take,
  });
}
