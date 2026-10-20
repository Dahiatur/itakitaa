import { Prisma } from "@prisma/client";

export function isUniqueConstraintError(
  error: unknown,
): error is Prisma.PrismaClientKnownRequestError {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  );
}

/**
 * Prisma reports a unique violation as either a column list or a constraint
 * name, depending on the driver and index. This checks both shapes without
 * ever exposing the raw error to a user.
 */
export function uniqueTargetIncludes(error: unknown, needle: string): boolean {
  if (!isUniqueConstraintError(error)) return false;
  const target = error.meta?.target;
  if (Array.isArray(target)) {
    return target.some((part) => String(part).includes(needle));
  }
  return typeof target === "string" && target.includes(needle);
}
