import { isProductionDeployment } from "@/lib/env";
import { logger } from "@/lib/logger";

/**
 * Dead-man switch for the nightly database backup (D098). GitHub emails about a
 * failed run, but not about one that never starts, so the cron tick asks GitHub
 * when the workflow last succeeded. The repository is public: no token needed.
 */
const LAST_SUCCESS_URL =
  "https://api.github.com/repos/Dahiatur/itakitaa/actions/workflows/backup.yml/runs?status=success&per_page=1";
const MAX_AGE_HOURS = 36;

export type BackupCheck = "skipped" | "fresh" | "stale" | "never" | "unknown";

export async function checkBackupFreshness({
  now,
  enabled = isProductionDeployment(),
  fetcher = fetch,
}: {
  now: Date;
  enabled?: boolean;
  fetcher?: typeof fetch;
}): Promise<BackupCheck> {
  // Once an hour is plenty, and stays well inside GitHub's anonymous limit.
  if (!enabled || now.getUTCMinutes() >= 10) return "skipped";

  let lastSuccess: string | undefined;
  try {
    const response = await fetcher(LAST_SUCCESS_URL, {
      headers: { Accept: "application/vnd.github+json", "User-Agent": "backup-check" },
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error(`GitHub returned ${response.status}`);
    const body = (await response.json()) as { workflow_runs: { run_started_at: string }[] };
    lastSuccess = body.workflow_runs[0]?.run_started_at;
  } catch (error) {
    // One refused call is normal (shared addresses hit GitHub's limit). The
    // noon Dhaka check reports it, so a check that never works can't stay quiet.
    const message = "Could not check the last database backup";
    if (now.getUTCHours() === 6) logger.error(message, error);
    else logger.warn(message, { reason: String(error) });
    return "unknown";
  }

  // No success yet means the backup has not been switched on.
  if (!lastSuccess) return "never";
  if (now.getTime() - Date.parse(lastSuccess) <= MAX_AGE_HOURS * 3_600_000) return "fresh";
  logger.error("Database backup is overdue: no successful run for over 36 hours", undefined, {
    lastSuccess,
  });
  return "stale";
}
