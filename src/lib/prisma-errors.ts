import { Prisma } from "@prisma/client";

export function isUniqueConstraintError(
  error: unknown,
): error is Prisma.PrismaClientKnownRequestError {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  );
}

/** Where the Cloudflare database driver puts the columns of a violation (D100). */
type DriverAdapterMeta = {
  driverAdapterError?: { cause?: { constraint?: { fields?: unknown; index?: unknown } } };
};

function uniqueTarget(error: Prisma.PrismaClientKnownRequestError): unknown {
  if (error.meta?.target) return error.meta.target;
  const constraint = (error.meta as DriverAdapterMeta | undefined)?.driverAdapterError?.cause
    ?.constraint;
  return constraint?.fields ?? constraint?.index;
}

/**
 * Prisma reports a unique violation as either a column list or a constraint
 * name, depending on the driver and index. This checks both shapes without
 * ever exposing the raw error to a user.
 */
export function uniqueTargetIncludes(error: unknown, needle: string): boolean {
  if (!isUniqueConstraintError(error)) return false;
  const target = uniqueTarget(error);
  if (Array.isArray(target)) {
    return target.some((part) => String(part).includes(needle));
  }
  return typeof target === "string" && target.includes(needle);
}
