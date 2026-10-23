import type { MetadataRoute } from "next";
import { getAppUrl } from "@/lib/env";

/**
 * Public pages only. Everything behind a login, every API route, and every
 * admin/tutor screen stays out of search engines. Tutor profiles are public
 * only while they are approved and active (see the sitemap and profile page).
 */
export default function robots(): MetadataRoute.Robots {
  const baseUrl = getAppUrl();

  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/policies"],
        disallow: [
          "/admin",
          "/tutor",
          "/dashboard",
          "/bookings",
          "/book",
          "/api",
          "/login",
          "/register",
          "/verify-email",
          "/forgot-password",
          "/reset-password",
        ],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
    host: baseUrl,
  };
}
