import { describe, expect, it, vi } from "vitest";
import { logger } from "@/lib/logger";
import { checkBackupFreshness } from "@/server/services/backup-check-service";

const now = new Date("2026-12-24T12:05:00Z");
const github = (runs: { run_started_at: string }[], status = 200) =>
  (async () => Response.json({ workflow_runs: runs }, { status })) as typeof fetch;
const check = (fetcher: typeof fetch) => checkBackupFreshness({ now, enabled: true, fetcher });

describe("checkBackupFreshness", () => {
  it("reports an error only when the last success is over 36 hours old", async () => {
    const error = vi.spyOn(logger, "error").mockImplementation(() => {});
    expect(await check(github([{ run_started_at: "2026-12-23T20:17:00Z" }]))).toBe("fresh");
    expect(error).not.toHaveBeenCalled();
    expect(await check(github([{ run_started_at: "2026-12-22T20:17:00Z" }]))).toBe("stale");
    expect(error).toHaveBeenCalledOnce();
    error.mockRestore();
  });

  it("stays quiet before the first success and when GitHub can't be reached", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(await check(github([]))).toBe("never");
    expect(await check(github([], 403))).toBe("unknown");
    const error = vi.spyOn(logger, "error").mockImplementation(() => {});
    expect(error).not.toHaveBeenCalled();
    const noonInDhaka = new Date("2026-12-24T06:00:00Z");
    await checkBackupFreshness({ now: noonInDhaka, enabled: true, fetcher: github([], 403) });
    expect(error).toHaveBeenCalledOnce();
    vi.restoreAllMocks();
  });

  it("asks GitHub only in the first tick of each hour", async () => {
    const fetcher = vi.fn();
    const later = new Date("2026-12-24T12:15:00Z");
    expect(await checkBackupFreshness({ now: later, enabled: true, fetcher })).toBe("skipped");
    expect(await checkBackupFreshness({ now, enabled: false, fetcher })).toBe("skipped");
    expect(fetcher).not.toHaveBeenCalled();
  });
});
