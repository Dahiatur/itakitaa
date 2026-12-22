import { describe, expect, it } from "vitest";
import { STUDENT_CANCELLATION_LADDER } from "@/config/payments";
import {
  getPolicy,
  POLICIES,
  POLICY_LAST_UPDATED,
  POLICY_SLUGS,
  policyHref,
  type PolicySlug,
} from "@/config/policies";
import { POLICY_CONTENT } from "@/config/policy-content";
import {
  formatAverageRating,
  hasFeaturedTutors,
  landingStatItems,
} from "@/lib/landing";
import { evaluateLaunchReadiness } from "@/lib/launch-readiness";
import {
  buildContentSecurityPolicy,
  buildSecurityHeaders,
} from "../../config/security-headers";

const completeProductionEnv: Record<string, string> = {
  NEXT_PUBLIC_SENTRY_DSN: "https://publickey@o123.ingest.sentry.io/456",
  NEXT_PUBLIC_APP_URL: "https://itakitaa.com",
  NEXTAUTH_URL: "https://itakitaa.com",
  NEXTAUTH_SECRET: "a".repeat(40),
  DATABASE_URL:
    "postgresql://user:pass@db.example.com:5432/postgres?sslmode=require",
  DIRECT_URL:
    "postgresql://user:pass@db.example.com:5432/postgres?sslmode=require",
  EMAIL_PROVIDER: "resend",
  RESEND_API_KEY: "re_test_key",
  EMAIL_FROM: "itakitaa <hello@itakitaa.com>",
  STORAGE_DRIVER: "r2",
  R2_ACCOUNT_ID: "account",
  R2_ACCESS_KEY_ID: "access",
  R2_SECRET_ACCESS_KEY: "secret",
  R2_PRIVATE_BUCKET: "private",
  R2_BUCKET: "itakitaa-media",
  R2_PUBLIC_BASE_URL: "https://media.itakitaa.com",
  PUSHER_APP_ID: "123",
  PUSHER_SECRET: "pusher-secret",
  NEXT_PUBLIC_PUSHER_KEY: "pusher-key",
  NEXT_PUBLIC_PUSHER_CLUSTER: "ap2",
  CRON_SECRET: "b".repeat(40),
  PAYMENT_PROVIDER: "manual",
  PLATFORM_BKASH_NUMBER: "01700000000",
  SUPPORT_WHATSAPP: "01700000000",
  NEXT_PUBLIC_SUPPORT_EMAIL: "support@itakitaa.com",
};

function statusOf(
  checks: ReturnType<typeof evaluateLaunchReadiness>["checks"],
  id: string,
): string | undefined {
  return checks.find((check) => check.id === id)?.status;
}

describe("policy registry and copy", () => {
  it("has exactly the four launch policies with unique slugs", () => {
    expect(POLICIES).toHaveLength(4);
    expect(new Set(POLICY_SLUGS).size).toBe(4);
    expect(POLICY_SLUGS).toEqual([
      "academic-integrity",
      "terms",
      "refund",
      "privacy",
    ]);

    for (const policy of POLICIES) {
      expect(policy.title.length).toBeGreaterThan(5);
      expect(policy.summary.length).toBeGreaterThan(30);
      expect(policy.description.length).toBeGreaterThan(30);
      expect(policyHref(policy.slug)).toBe(`/policies/${policy.slug}`);
      expect(getPolicy(policy.slug)?.slug).toBe(policy.slug);
    }

    expect(getPolicy("nope")).toBeNull();
    expect(POLICY_LAST_UPDATED).toMatch(/^\d{1,2} \w+ \d{4}$/);
  });

  it("has substantial, non-empty content for every policy", () => {
    for (const slug of POLICY_SLUGS) {
      const sections = POLICY_CONTENT[slug as PolicySlug];
      expect(sections.length).toBeGreaterThanOrEqual(5);

      for (const section of sections) {
        expect(section.heading.trim().length).toBeGreaterThan(3);
        expect(section.blocks.length).toBeGreaterThan(0);

        for (const block of section.blocks) {
          if (block.kind === "paragraph" || block.kind === "callout") {
            expect(block.text.trim().length).toBeGreaterThan(20);
          } else if (block.kind === "list" || block.kind === "steps") {
            expect(block.items.length).toBeGreaterThan(0);
            for (const item of block.items) {
              expect(item.trim().length).toBeGreaterThan(10);
            }
          } else {
            expect(block.headers).toHaveLength(3);
            expect(block.rows.length).toBeGreaterThan(0);
          }
        }
      }
    }
  });

  it("quotes the same cancellation percentages the money engine applies", () => {
    const refundSections = POLICY_CONTENT.refund;
    const table = refundSections
      .flatMap((section) => section.blocks)
      .find((block) => block.kind === "table");

    expect(table?.kind).toBe("table");
    if (table?.kind !== "table") return;

    expect(table.rows).toHaveLength(STUDENT_CANCELLATION_LADDER.length);
    STUDENT_CANCELLATION_LADDER.forEach((terms, index) => {
      expect(table.rows[index][1]).toContain(`${terms.refundPercent}%`);
    });
  });
});

describe("honest landing numbers", () => {
  const emptyStats = {
    tutorCount: 0,
    reviewCount: 0,
    averageRating: null,
    completedSessions: 0,
  };

  it("shows no invented numbers when there is no activity", () => {
    expect(landingStatItems(emptyStats)).toEqual([]);
    expect(hasFeaturedTutors(emptyStats)).toBe(false);
    expect(hasFeaturedTutors(null)).toBe(false);
  });

  it("uses singular labels and drops zero values", () => {
    const items = landingStatItems({
      tutorCount: 1,
      reviewCount: 1,
      averageRating: 4.44,
      completedSessions: 0,
    });

    expect(items).toEqual([
      { value: "1", label: "verified tutor" },
      { value: "1", label: "student review" },
      { value: "4.4", label: "average rating" },
    ]);
  });

  it("omits a rating when there are no visible reviews", () => {
    const items = landingStatItems({
      tutorCount: 3,
      reviewCount: 0,
      averageRating: 5,
      completedSessions: 12,
    });

    expect(items.map((item) => item.label)).toEqual([
      "verified tutors",
      "sessions completed",
    ]);
  });

  it("formats ratings safely", () => {
    expect(formatAverageRating(null)).toBeNull();
    expect(formatAverageRating(0)).toBeNull();
    expect(formatAverageRating(4.85)).toBe("4.9");
    expect(formatAverageRating(Number.NaN)).toBeNull();
    expect(formatAverageRating(6)).toBeNull();
  });
});

describe("security headers", () => {
  it("locks down framing, objects, and forms in production", () => {
    const csp = buildContentSecurityPolicy(
      {
        R2_PUBLIC_BASE_URL: "https://media.itakitaa.com",
        R2_ACCOUNT_ID: "abc123account",
      },
      { production: true },
    );

    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("base-uri 'self'");
    expect(csp).toContain("form-action 'self'");
    expect(csp).toContain("upgrade-insecure-requests");
    expect(csp).toContain("https://media.itakitaa.com");
    expect(csp).toContain("https://abc123account.r2.cloudflarestorage.com");
    expect(csp).toContain("wss://*.pusher.com");
    expect(csp).not.toContain("'unsafe-eval'");
    expect(csp).not.toContain("ws://localhost:3000");
  });

  it("allows the dev server and HMR only outside production", () => {
    const csp = buildContentSecurityPolicy({}, { production: false });

    expect(csp).toContain("'unsafe-eval'");
    expect(csp).toContain("ws://localhost:3000");
    expect(csp).not.toContain("upgrade-insecure-requests");
  });

  it("ignores an invalid R2 URL instead of opening the policy", () => {
    const csp = buildContentSecurityPolicy(
      { R2_PUBLIC_BASE_URL: "not a url" },
      { production: true },
    );

    expect(csp).not.toContain("not a url");
    expect(csp).toMatch(/img-src 'self' data: blob:;/);
  });

  it("adds HSTS only in production and keeps the baseline headers", () => {
    const production = buildSecurityHeaders({}, { production: true });
    const development = buildSecurityHeaders({}, { production: false });

    const keys = (headers: Array<{ key: string }>) =>
      headers.map((header) => header.key);

    expect(keys(production)).toContain("Strict-Transport-Security");
    expect(keys(development)).not.toContain("Strict-Transport-Security");
    expect(keys(production)).toContain("Content-Security-Policy");
    expect(keys(production)).toContain("X-Content-Type-Options");
    expect(keys(production)).toContain("X-Frame-Options");
    expect(keys(production)).toContain("Referrer-Policy");
    expect(keys(production)).toContain("Cross-Origin-Resource-Policy");
    expect(keys(production)).toContain("Origin-Agent-Cluster");
    expect(keys(production)).toContain("X-Permitted-Cross-Domain-Policies");
  });
});

describe("launch readiness", () => {
  it("passes a complete production configuration", () => {
    const result = evaluateLaunchReadiness(completeProductionEnv, {
      production: true,
    });

    expect(result.ready).toBe(true);
    expect(result.failures).toBe(0);
    expect(result.warnings).toBe(0);
    expect(result.production).toBe(true);
  });

  it("refuses console email and local storage in production", () => {
    const result = evaluateLaunchReadiness(
      {
        ...completeProductionEnv,
        EMAIL_PROVIDER: "console",
        RESEND_API_KEY: "",
        STORAGE_DRIVER: "local",
      },
      { production: true },
    );

    expect(result.ready).toBe(false);
    expect(statusOf(result.checks, "email-provider")).toBe("fail");
    expect(statusOf(result.checks, "resend-key")).toBe("fail");
    expect(statusOf(result.checks, "storage-driver")).toBe("fail");
  });

  it("fails on missing secrets, HTTP URLs, and the unimplemented merchant API", () => {
    const result = evaluateLaunchReadiness(
      {
        ...completeProductionEnv,
        NEXT_PUBLIC_APP_URL: "http://itakitaa.com",
        NEXTAUTH_SECRET: "short",
        CRON_SECRET: "",
        PAYMENT_PROVIDER: "bkash",
        PLATFORM_BKASH_NUMBER: "",
      },
      { production: true },
    );

    expect(statusOf(result.checks, "app-url")).toBe("fail");
    expect(statusOf(result.checks, "auth-secret")).toBe("fail");
    expect(statusOf(result.checks, "cron-secret")).toBe("fail");
    expect(statusOf(result.checks, "payment-provider")).toBe("fail");
    expect(statusOf(result.checks, "bkash-number")).toBe("fail");
  });

  it("warns, but does not block launch, without error monitoring", () => {
    const result = evaluateLaunchReadiness(
      { ...completeProductionEnv, NEXT_PUBLIC_SENTRY_DSN: "" },
      { production: true },
    );
    expect(result.ready).toBe(true);
    expect(statusOf(result.checks, "error-monitoring")).toBe("warn");
  });

  it("refuses phone verification with the console SMS provider", () => {
    const on = evaluateLaunchReadiness(
      {
        ...completeProductionEnv,
        PHONE_VERIFICATION: "signup_and_login",
        SMS_PROVIDER: "console",
      },
      { production: true },
    );
    expect(statusOf(on.checks, "phone-verification")).toBe("fail");

    const off = evaluateLaunchReadiness(
      { ...completeProductionEnv, PHONE_VERIFICATION: "off" },
      { production: true },
    );
    expect(statusOf(off.checks, "phone-verification")).toBe("pass");
  });

  it("needs BulkSMSBD keys when that provider is on", () => {
    const base = {
      ...completeProductionEnv,
      PHONE_VERIFICATION: "signup_and_login",
      SMS_PROVIDER: "bulksmsbd",
    };
    const missing = evaluateLaunchReadiness(base, { production: true });
    expect(statusOf(missing.checks, "phone-verification")).toBe("pass");
    expect(statusOf(missing.checks, "bulksmsbd-keys")).toBe("fail");

    const set = evaluateLaunchReadiness(
      { ...base, BULKSMSBD_API_KEY: "k", BULKSMSBD_SENDER_ID: "8809612345678" },
      { production: true },
    );
    expect(statusOf(set.checks, "bulksmsbd-keys")).toBe("pass");
  });

  it("fails when the session and cron secrets are the same", () => {
    const result = evaluateLaunchReadiness(
      {
        ...completeProductionEnv,
        NEXTAUTH_SECRET: "c".repeat(40),
        CRON_SECRET: "c".repeat(40),
      },
      { production: true },
    );

    expect(result.ready).toBe(false);
    expect(statusOf(result.checks, "secrets-differ")).toBe("fail");
  });

  it("warns when DATABASE_URL does not require TLS", () => {
    const result = evaluateLaunchReadiness(
      {
        ...completeProductionEnv,
        DATABASE_URL: "postgresql://user:pass@db.example.com:5432/postgres",
      },
      { production: true },
    );

    expect(result.ready).toBe(true);
    expect(statusOf(result.checks, "database-ssl")).toBe("warn");
  });

  it("treats partial Pusher config as broken and absent Pusher as a warning", () => {
    const partial = evaluateLaunchReadiness(
      {
        ...completeProductionEnv,
        PUSHER_SECRET: "",
      },
      { production: true },
    );
    expect(statusOf(partial.checks, "pusher")).toBe("fail");

    const none = evaluateLaunchReadiness(
      {
        ...completeProductionEnv,
        PUSHER_APP_ID: "",
        PUSHER_SECRET: "",
        NEXT_PUBLIC_PUSHER_KEY: "",
        NEXT_PUBLIC_PUSHER_CLUSTER: "",
      },
      { production: true },
    );
    expect(none.ready).toBe(true);
    expect(statusOf(none.checks, "pusher")).toBe("warn");
  });

  it("warns instead of failing in development", () => {
    const result = evaluateLaunchReadiness(
      {
        NEXT_PUBLIC_APP_URL: "http://localhost:3000",
        EMAIL_PROVIDER: "console",
        STORAGE_DRIVER: "local",
      },
      { production: false },
    );

    expect(result.production).toBe(false);
    expect(result.ready).toBe(true);
    expect(result.failures).toBe(0);
    expect(result.warnings).toBeGreaterThan(0);
  });
});
