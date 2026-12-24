import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { getAppUrl } from "@/lib/env";
import { logger } from "@/lib/logger";

export type ApiErrorFields = Record<string, string>;

export class ApiError extends Error {
  code: string;
  status: number;
  fields?: ApiErrorFields;

  constructor(
    code: string,
    message: string,
    status = 400,
    fields?: ApiErrorFields,
  ) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.status = status;
    this.fields = fields;
  }
}

export function jsonOk<T>(data: T, status = 200) {
  return NextResponse.json({ ok: true, data }, { status });
}

export function jsonError(
  code: string,
  message: string,
  status = 400,
  fields?: ApiErrorFields,
) {
  return NextResponse.json(
    { ok: false, error: { code, message, fields } },
    { status },
  );
}

export async function readJson(request: Request): Promise<unknown> {
  try {
    // Postgres refuses a NUL character anywhere in a text value.
    return JSON.parse(await request.text(), (_key, value) =>
      typeof value === "string" ? value.replaceAll("\0", "") : value,
    );
  } catch {
    throw new ApiError(
      "INVALID_JSON",
      "We couldn't read that request. Please refresh and try again.",
      400,
    );
  }
}

/**
 * Lightweight CSRF guard for cookie-authenticated mutations.
 * Allows same-origin browser requests and non-browser requests with no Origin.
 */
export function assertSameOrigin(request: Request): void {
  if (["GET", "HEAD", "OPTIONS"].includes(request.method)) return;

  const origin = request.headers.get("origin");
  if (!origin) return;

  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    throw new ApiError("BAD_ORIGIN", "That request came from an unknown place.", 403);
  }

  const allowed = new Set<string>();
  const host = request.headers.get("host");
  if (host) allowed.add(host);
  try {
    allowed.add(new URL(getAppUrl()).host);
  } catch {
    // Ignore malformed app URL; host check still applies.
  }

  if (!allowed.has(originHost)) {
    throw new ApiError(
      "BAD_ORIGIN",
      "That request came from an unknown place. Please refresh and try again.",
      403,
    );
  }
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return request.headers.get("x-real-ip") || "unknown";
}

export function handleApiError(error: unknown) {
  if (error instanceof ApiError) {
    return jsonError(error.code, error.message, error.status, error.fields);
  }

  if (error instanceof ZodError) {
    const fields: ApiErrorFields = {};
    for (const issue of error.issues) {
      const key = issue.path.join(".") || "form";
      if (!fields[key]) fields[key] = issue.message;
    }
    return jsonError(
      "VALIDATION_ERROR",
      "Some details need a quick fix.",
      400,
      fields,
    );
  }

  logger.error("Unhandled API error", error);
  return jsonError(
    "INTERNAL_ERROR",
    "Something went wrong on our side. Please try again in a moment.",
    500,
  );
}
