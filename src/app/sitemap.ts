import type { MetadataRoute } from "next";
import { POLICIES, policyHref } from "@/config/policies";
import { getAppUrl } from "@/lib/env";
import { logger } from "@/lib/logger";
import { listApprovedTutorSlugs } from "@/server/services/search-service";
import { listIndexableLandingPaths } from "@/server/services/seo-landing-service";
import { isSampleContentOn } from "@/server/settings-cache";

export const dynamic = "force-dynamic";

/**
 * Public pages plus one entry per approved tutor and each policy page. The tutor
 * query only selects slugs and timestamps, so no names, emails, media keys, or
 * Meet links reach the generated sitemap.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = getAppUrl();
  const now = new Date();

  const staticEntries: MetadataRoute.Sitemap = [
    {
      url: baseUrl,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${baseUrl}/search`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/for-tutors`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.6,
    },
    {
      url: `${baseUrl}/for-parents`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.5,
    },
    ...["/courses", "/classes", "/about", "/support", "/faq"].map((path) => ({
      url: `${baseUrl}${path}`,
      lastModified: now,
      changeFrequency: "monthly" as const,
      priority: 0.5,
    })),
    {
      url: `${baseUrl}/policies`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.4,
    },
    ...POLICIES.map((policy) => ({
      url: `${baseUrl}${policyHref(policy.slug)}`,
      lastModified: now,
      changeFrequency: "monthly" as const,
      priority: 0.4,
    })),
  ];

  try {
    const [tutors, landingPaths, sample] = await Promise.all([
      listApprovedTutorSlugs(),
      listIndexableLandingPaths(),
      isSampleContentOn(),
    ]);

    // Subject and university pages (D066). Hubs are left out while sample
    // content is on, because their counts would come from sample tutors.
    const hubs = sample ? [] : ["/subjects", "/universities"];

    return [
      ...staticEntries,
      ...hubs.map((path) => ({
        url: `${baseUrl}${path}`,
        lastModified: now,
        changeFrequency: "weekly" as const,
        priority: 0.7,
      })),
      ...landingPaths.map((path) => ({
        url: `${baseUrl}${path}`,
        lastModified: now,
        changeFrequency: "daily" as const,
        priority: 0.7,
      })),
      ...tutors.map((tutor) => ({
        url: `${baseUrl}/tutors/${tutor.slug}`,
        lastModified: tutor.updatedAt,
        changeFrequency: "weekly" as const,
        priority: 0.7,
      })),
    ];
  } catch (error) {
    // A database hiccup should never take the whole sitemap down. Static pages
    // still go out; the next request will try the profiles again.
    logger.warn("Could not list tutor profiles for the sitemap", {
      error: error instanceof Error ? error.message : String(error),
    });
    return staticEntries;
  }
}
