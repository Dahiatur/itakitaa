import { cache } from "react";
import { revalidateTag, unstable_cache } from "next/cache";
import type { CommissionRates } from "@/config/payments";
import { prisma } from "@/lib/db";
import { isProductionDeployment } from "@/lib/env";
import {
  readPlatformSettings,
  type PlatformSettings,
} from "@/server/services/settings-service";

/**
 * Cached platform settings for pages (D059). Every public page needs the
 * sample-content switch and the commission rates, and the database is far
 * away, so pages read a cached copy. Saving a setting clears it at once.
 */

export const PLATFORM_SETTINGS_TAG = "platform-settings";

const cachedRead = unstable_cache(
  () => readPlatformSettings(prisma),
  // Bump the version whenever PlatformSettings changes shape, so a copy cached
  // by an older deployment is never read as the new shape.
  ["platform-settings-v3"],
  { tags: [PLATFORM_SETTINGS_TAG], revalidate: 300 },
);

/**
 * Inside Next the cached copy is used. Outside it (unit and integration
 * tests, scripts) there is no cache to use, so the database is read directly.
 */
export const getPlatformSettings = cache(
  async (): Promise<PlatformSettings> => {
    if (!process.env.NEXT_RUNTIME) return readPlatformSettings(prisma);
    return cachedRead();
  },
);

export async function isSampleContentOn(): Promise<boolean> {
  // A preview build can force sample content on with SAMPLE_CONTENT=on, so a
  // design preview has something to show without touching the shared
  // database setting. Production always follows the admin setting.
  if (!isProductionDeployment() && process.env.SAMPLE_CONTENT === "on") return true;
  return (await getPlatformSettings()).sampleContent;
}

/** Call after a setting changes, from a route handler. */
export function clearPlatformSettingsCache(): void {
  revalidateTag(PLATFORM_SETTINGS_TAG, { expire: 0 });
}

export async function getCommissionRates(): Promise<CommissionRates> {
  const settings = await getPlatformSettings();
  return {
    oneOnOnePercent: settings.commissionOneOnOnePercent,
    cohortPercent: settings.commissionCohortPercent,
  };
}
