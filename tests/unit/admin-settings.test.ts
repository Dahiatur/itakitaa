import { describe, expect, it, vi } from "vitest";
import { ADMIN_NAV, activeAdminHref } from "@/config/admin-nav";
import { studentFaqs, tutorFaqs } from "@/config/faqs";
import { DEFAULT_COMMISSION_RATES } from "@/config/payments";
import { POLICY_CONTENT } from "@/config/policy-content";
import {
  SETTING_COMMISSION_ONE_ON_ONE,
  SETTING_DEFINITIONS,
  SETTING_PHONE_VERIFICATION,
  SETTING_SAMPLE_CONTENT,
} from "@/config/settings";
import {
  ADMIN_PERMISSIONS,
  ADMIN_ROLES,
  adminCan,
  adminRoleOf,
  roleCan,
} from "@/lib/admin-roles";
import { isProductionDeployment } from "@/lib/env";
import { adminHealthAlerts } from "@/server/services/admin-overview-service";
import { parseAdminSearchQuery } from "@/server/services/admin-search-service";
import {
  defaultSettingValue,
  parseSettingInput,
  resolvePlatformSettings,
  settingGuardMessage,
  updatePlatformSetting,
} from "@/server/services/settings-service";

const env = (values: Record<string, string>) => values as unknown as NodeJS.ProcessEnv;

describe("settings registry", () => {
  it("has unique keys and defaults inside each range", () => {
    const keys = SETTING_DEFINITIONS.map((definition) => definition.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const definition of SETTING_DEFINITIONS) {
      if (definition.kind === "int") {
        expect(definition.defaultValue).toBeGreaterThanOrEqual(definition.min);
        expect(definition.defaultValue).toBeLessThanOrEqual(definition.max);
      }
    }
  });

  it("uses the code defaults when nothing is stored", () => {
    expect(resolvePlatformSettings([], env({}))).toMatchObject({
      commissionOneOnOnePercent: 15,
      commissionCohortPercent: 25,
      cohortMaxSeats: 10,
      sampleContent: false,
      phoneVerification: false,
      referralsOn: true,
      referralFriendDiscount: 50,
      referralReward: 50,
    });
  });

  it("takes the sample-content and SMS defaults from the environment", () => {
    const settings = resolvePlatformSettings(
      [],
      env({ SAMPLE_CONTENT: "on", PHONE_VERIFICATION: "signup_and_login" }),
    );
    expect(settings.sampleContent).toBe(true);
    expect(settings.phoneVerification).toBe(true);
  });

  it("lets a stored value override the environment", () => {
    const settings = resolvePlatformSettings(
      [
        { key: SETTING_SAMPLE_CONTENT, value: false },
        { key: SETTING_COMMISSION_ONE_ON_ONE, value: 18 },
      ],
      env({ SAMPLE_CONTENT: "on" }),
    );
    expect(settings.sampleContent).toBe(false);
    expect(settings.commissionOneOnOnePercent).toBe(18);
  });

  it("ignores stored values that are out of range or the wrong type", () => {
    const settings = resolvePlatformSettings(
      [
        { key: SETTING_COMMISSION_ONE_ON_ONE, value: 90 },
        { key: "cohort.maxSeats", value: 7.5 },
        { key: SETTING_SAMPLE_CONTENT, value: "yes" },
      ],
      env({}),
    );
    expect(settings.commissionOneOnOnePercent).toBe(15);
    expect(settings.cohortMaxSeats).toBe(10);
    expect(settings.sampleContent).toBe(false);
  });
});

describe("parsing what the admin typed", () => {
  const commission = SETTING_DEFINITIONS.find((d) => d.key === SETTING_COMMISSION_ONE_ON_ONE)!;
  const sample = SETTING_DEFINITIONS.find((d) => d.key === SETTING_SAMPLE_CONTENT)!;

  it("accepts whole numbers in range, as numbers or text", () => {
    expect(parseSettingInput(commission, 18)).toBe(18);
    expect(parseSettingInput(commission, " 20 ")).toBe(20);
  });

  it("rejects fractions, blanks and numbers out of range", () => {
    for (const bad of [17.5, "", "abc", 4, 41, null]) {
      expect(() => parseSettingInput(commission, bad)).toThrowError(/whole number from 5 to 40/);
    }
  });

  it("reads on and off switches", () => {
    expect(parseSettingInput(sample, true)).toBe(true);
    expect(parseSettingInput(sample, "off")).toBe(false);
    expect(() => parseSettingInput(sample, "maybe")).toThrowError(/on or off/);
  });
});

describe("setting guards", () => {
  it("won't turn on SMS login codes in production without a real SMS provider", () => {
    expect(
      settingGuardMessage(SETTING_PHONE_VERIFICATION, true, {
        production: true,
        smsProvider: "console",
      }),
    ).toMatch(/real SMS provider/);
    expect(
      settingGuardMessage(SETTING_PHONE_VERIFICATION, true, {
        production: true,
        smsProvider: "bulksmsbd",
      }),
    ).toBeNull();
    expect(
      settingGuardMessage(SETTING_PHONE_VERIFICATION, true, {
        production: false,
        smsProvider: "console",
      }),
    ).toBeNull();
    expect(
      settingGuardMessage(SETTING_PHONE_VERIFICATION, false, {
        production: true,
        smsProvider: "console",
      }),
    ).toBeNull();
  });

  it("tells production from preview deployments", () => {
    expect(isProductionDeployment(env({ VERCEL_ENV: "production" }))).toBe(true);
    expect(isProductionDeployment(env({ VERCEL_ENV: "preview", NODE_ENV: "production" }))).toBe(false);
    // A test copy on Cloudflare (D100).
    expect(isProductionDeployment(env({ NEXT_PUBLIC_DEPLOY_ENV: "preview", NODE_ENV: "production" }))).toBe(false);
    expect(isProductionDeployment(env({ NODE_ENV: "production" }))).toBe(true);
    expect(isProductionDeployment(env({ NODE_ENV: "development" }))).toBe(false);
  });
});

function fakeClient(options: { role?: string; stored?: Array<{ key: string; value: unknown }> } = {}) {
  const upsert = vi.fn().mockResolvedValue({});
  const createAudit = vi.fn().mockResolvedValue({});
  const tx = { platformSetting: { upsert }, auditLog: { create: createAudit } };
  const client = {
    user: { findUnique: vi.fn().mockResolvedValue(options.role ? { role: options.role } : null) },
    platformSetting: { findMany: vi.fn().mockResolvedValue(options.stored ?? []) },
    $transaction: vi.fn(async (fn: (t: typeof tx) => Promise<unknown>) => fn(tx)),
  };
  return { client, upsert, createAudit };
}

const preview = { production: false, smsProvider: "console" };

describe("changing a setting", () => {
  it("saves the value and writes an audit row with the old value and the reason", async () => {
    const { client, upsert, createAudit } = fakeClient({ role: "ADMIN" });
    const result = await updatePlatformSetting(
      { adminId: "admin1", key: SETTING_COMMISSION_ONE_ON_ONE, value: "18", reason: "Exam season promo ended" },
      { client: client as never, guard: preview },
    );
    expect(result).toEqual({
      key: SETTING_COMMISSION_ONE_ON_ONE,
      previous: 15,
      next: 18,
      changed: true,
    });
    expect(upsert).toHaveBeenCalledWith(
      expect.objectContaining({ update: { value: 18, updatedById: "admin1" } }),
    );
    expect(createAudit).toHaveBeenCalledWith({
      data: {
        actorId: "admin1",
        action: "SETTING_UPDATED",
        entityType: "PlatformSetting",
        entityId: SETTING_COMMISSION_ONE_ON_ONE,
        metadata: { previous: 15, next: 18, reason: "Exam season promo ended" },
      },
    });
  });

  it("writes nothing when the value is unchanged", async () => {
    const { client, upsert, createAudit } = fakeClient({ role: "ADMIN", stored: [{ key: SETTING_COMMISSION_ONE_ON_ONE, value: 18 }] });
    const result = await updatePlatformSetting(
      { adminId: "admin1", key: SETTING_COMMISSION_ONE_ON_ONE, value: 18, reason: "Same again" },
      { client: client as never, guard: preview },
    );
    expect(result.changed).toBe(false);
    expect(upsert).not.toHaveBeenCalled();
    expect(createAudit).not.toHaveBeenCalled();
  });

  it("refuses people who aren't admins, unknown keys, missing reasons and blocked values", async () => {
    const tutor = fakeClient({ role: "TUTOR" });
    await expect(
      updatePlatformSetting(
        { adminId: "t1", key: SETTING_COMMISSION_ONE_ON_ONE, value: 18, reason: "Because" },
        { client: tutor.client as never, guard: preview },
      ),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    const admin = fakeClient({ role: "ADMIN" });
    await expect(
      updatePlatformSetting(
        { adminId: "a1", key: "commission.elite", value: 8, reason: "Because" },
        { client: admin.client as never, guard: preview },
      ),
    ).rejects.toMatchObject({ code: "UNKNOWN_SETTING" });
    await expect(
      updatePlatformSetting(
        { adminId: "a1", key: SETTING_COMMISSION_ONE_ON_ONE, value: 18, reason: " " },
        { client: admin.client as never, guard: preview },
      ),
    ).rejects.toMatchObject({ code: "INVALID_SETTING" });
    await expect(
      updatePlatformSetting(
        { adminId: "a1", key: SETTING_PHONE_VERIFICATION, value: true, reason: "Go live" },
        { client: admin.client as never, guard: { production: true, smsProvider: "console" } },
      ),
    ).rejects.toMatchObject({ code: "SETTING_BLOCKED" });
    expect(admin.upsert).not.toHaveBeenCalled();
  });
});

describe("published copy keeps fees private (D077)", () => {
  const leaks = /(keeps?|commission|fee)[^.]*\d+\s*%|৳\s*150|৳\s*350/i;

  it("never quotes the commission or the rate range in the FAQs", () => {
    for (const faq of [...studentFaqs(), ...tutorFaqs()]) {
      expect(faq.answer).not.toMatch(leaks);
    }
  });

  it("never quotes the commission in the Terms, and says fees may change", () => {
    const text = JSON.stringify(POLICY_CONTENT.terms);
    expect(text).not.toMatch(leaks);
    expect(text).toContain("may change at itakitaa's discretion");
  });

  it("defaults match the settings registry", () => {
    const definition = SETTING_DEFINITIONS.find((d) => d.key === SETTING_COMMISSION_ONE_ON_ONE)!;
    expect(defaultSettingValue(definition)).toBe(DEFAULT_COMMISSION_RATES.oneOnOnePercent);
  });
});

describe("admin roles", () => {
  it("gives owners everything and keeps settings owner-only", () => {
    for (const permission of ADMIN_PERMISSIONS) expect(roleCan("OWNER", permission)).toBe(true);
    for (const role of ADMIN_ROLES.filter((r) => r !== "OWNER")) {
      expect(roleCan(role, "settings.manage")).toBe(false);
      expect(roleCan(role, "overview.view")).toBe(true);
    }
  });

  it("splits money, operations and support work", () => {
    expect(roleCan("FINANCE", "payouts.manage")).toBe(true);
    expect(roleCan("FINANCE", "tutors.review")).toBe(false);
    expect(roleCan("OPERATIONS", "payments.manage")).toBe(true);
    expect(roleCan("OPERATIONS", "refunds.manage")).toBe(false);
    expect(roleCan("SUPPORT", "disputes.manage")).toBe(true);
    expect(roleCan("SUPPORT", "payments.manage")).toBe(false);
  });

  it("reads each admin's stored role, and nobody else is an admin (D082)", () => {
    expect(adminRoleOf({ role: "ADMIN", adminRole: "FINANCE" })).toBe("FINANCE");
    expect(adminRoleOf({ role: "TUTOR", adminRole: "OWNER" })).toBeNull();
    expect(adminCan({ role: "STUDENT", adminRole: null }, "overview.view")).toBe(false);
    expect(adminCan({ role: "ADMIN", adminRole: "OWNER" }, "settings.manage")).toBe(true);
    expect(adminCan({ role: "ADMIN", adminRole: "SUPPORT" }, "payouts.manage")).toBe(false);
  });

  it("gives an admin with no stored role no access at all", () => {
    expect(adminRoleOf({ role: "ADMIN", adminRole: null })).toBeNull();
    for (const permission of ADMIN_PERMISSIONS) {
      expect(adminCan({ role: "ADMIN", adminRole: null }, permission)).toBe(false);
    }
  });

  it("keeps the team page for owners only", () => {
    expect(roleCan("OWNER", "team.manage")).toBe(true);
    for (const role of ADMIN_ROLES.filter((r) => r !== "OWNER")) {
      expect(roleCan(role, "team.manage")).toBe(false);
    }
  });
});

describe("admin navigation", () => {
  it("uses known permissions and unique links", () => {
    const items = ADMIN_NAV.flatMap((group) => group.items);
    expect(new Set(items.map((item) => item.href)).size).toBe(items.length);
    for (const item of items) expect(ADMIN_PERMISSIONS).toContain(item.permission);
  });

  it("highlights the section a page belongs to", () => {
    expect(activeAdminHref("/admin")).toBe("/admin");
    expect(activeAdminHref("/admin/payments/abc")).toBe("/admin/payments");
    expect(activeAdminHref("/admin/settings")).toBe("/admin/settings");
    expect(activeAdminHref("/admin/search")).toBeNull();
    expect(activeAdminHref("/admin/paymentsx")).toBeNull();
  });
});

describe("health alerts", () => {
  const calm = { overduePayments: 0, underFilledCohorts: 0 };

  it("warns about sample content only on the live site", () => {
    const on = { sampleContent: true, phoneVerification: true };
    expect(adminHealthAlerts({ settings: on, counts: calm, production: true }).map((a) => a.id)).toEqual([
      "sample-content",
    ]);
    expect(adminHealthAlerts({ settings: on, counts: calm, production: false })).toEqual([]);
  });

  it("puts overdue payments and short classes first", () => {
    const alerts = adminHealthAlerts({
      settings: { sampleContent: true, phoneVerification: false },
      counts: { overduePayments: 2, underFilledCohorts: 1 },
      production: true,
    });
    expect(alerts.map((a) => a.id)).toEqual([
      "overdue-payments",
      "under-filled-cohorts",
      "sample-content",
      "phone-verification-off",
    ]);
    expect(alerts[0].title).toBe("2 payments are past the 12-hour review time");
    expect(alerts[1].title).toBe("1 group class starts within 24 hours below 3 seats");
  });
});

describe("admin search query", () => {
  it("needs at least two characters", () => {
    expect(parseAdminSearchQuery("")).toBeNull();
    expect(parseAdminSearchQuery(" a ")).toBeNull();
  });

  it("upper-cases codes and TrxIDs", () => {
    expect(parseAdminSearchQuery("itk-ab12-cd34")).toMatchObject({ code: "ITK-AB12-CD34", phoneDigits: null });
  });

  it("turns Bangladeshi phone formats into local digits", () => {
    expect(parseAdminSearchQuery("+880 1712-345678")?.phoneDigits).toBe("01712345678");
    expect(parseAdminSearchQuery("01712345678")?.phoneDigits).toBe("01712345678");
    expect(parseAdminSearchQuery("123")?.phoneDigits).toBeNull();
    expect(parseAdminSearchQuery("Farzana")?.phoneDigits).toBeNull();
  });
});
