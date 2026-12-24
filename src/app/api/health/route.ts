import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

// Uptime monitors (D072) poll this every few minutes. Never cache it, or a
// down database could still look healthy.
const NO_STORE = { "Cache-Control": "no-store, max-age=0" };

export async function GET() {
  const startedAt = Date.now();

  try {
    const [row] = await prisma.$queryRaw<{ timeZone: string }[]>`
      SELECT current_setting('TimeZone') AS "timeZone"`;
    // The database driver used on Cloudflare saves every time wrongly unless
    // the database runs in UTC (D100).
    if (process.env.DEPLOY_TARGET === "cloudflare" && !/^(Etc\/)?UTC$/.test(row?.timeZone ?? "")) {
      return NextResponse.json(
        { ok: false, status: "degraded", db: "not-utc", time: new Date().toISOString() },
        { status: 503, headers: NO_STORE },
      );
    }
    return NextResponse.json(
      {
        ok: true,
        status: "ok",
        db: "up",
        latencyMs: Date.now() - startedAt,
        time: new Date().toISOString(),
      },
      { headers: NO_STORE },
    );
  } catch {
    return NextResponse.json(
      {
        ok: false,
        status: "degraded",
        db: "down",
        time: new Date().toISOString(),
      },
      { status: 503, headers: NO_STORE },
    );
  }
}
