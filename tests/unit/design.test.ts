import { describe, expect, it, vi } from "vitest";
import { DESIGN_KEYS, SETTING_DEFINITIONS, definitionsForPage } from "@/config/settings";
import { AA, INK, WHITE, brandShades, contrast, highlightShades, normalizeHex } from "@/lib/color";
import { DEFAULT_THEME, previewVariables, themeCss } from "@/lib/theme";
import {
  crossSettingGuardMessage,
  isSafeLink,
  parseSettingInput,
  resolvePlatformSettings,
  settingGuardMessage,
  updatePlatformSettings,
} from "@/server/services/settings-service";

const preview = { production: false, smsProvider: "console" };
const def = (key: string) => SETTING_DEFINITIONS.find((d) => d.key === key)!;

describe("colour maths", () => {
  it("normalises colour codes and rejects anything else", () => {
    expect(normalizeHex("#2337C6")).toBe("#2337c6");
    expect(normalizeHex("2337c6")).toBe("#2337c6");
    expect(normalizeHex("#abc")).toBe("#aabbcc");
    for (const bad of ["red", "#12345", "#12345g", "url(x)", "#123456;}", 42]) {
      expect(normalizeHex(bad)).toBeNull();
    }
  });

  it("matches WCAG contrast for known pairs", () => {
    expect(contrast(WHITE, "#000000")).toBeCloseTo(21, 0);
    expect(contrast("#2337c6", WHITE)).toBeGreaterThan(AA);
    expect(contrast("#ddf54a", INK)).toBeGreaterThan(AA);
  });

  it("derives readable shades", () => {
    const brand = brandShades("#0f766e");
    expect(contrast(brand.dark, WHITE)).toBeGreaterThan(contrast(brand.base, WHITE));
    for (const color of ["#ddf54a", "#fde047", "#86efac", "#7dd3fc", "#f9a8d4"]) {
      const shades = highlightShades(color);
      expect(contrast(shades.ink, shades.soft)).toBeGreaterThanOrEqual(AA);
    }
  });
});

describe("theme CSS", () => {
  it("adds nothing while the design is the original", () => {
    expect(themeCss(DEFAULT_THEME)).toBe("");
  });

  it("overrides only what changed", () => {
    const css = themeCss({ ...DEFAULT_THEME, brandColor: "#0f766e", cornerStyle: "round" });
    expect(css).toContain("--color-ballpoint:#0f766e");
    expect(css).toContain("--radius-card:1.25rem");
    expect(css).not.toContain("--color-highlighter");
    expect(css.startsWith(":root{")).toBe(true);
  });

  it("gives the preview every variable so it ignores the live theme", () => {
    expect(previewVariables(DEFAULT_THEME)["--color-ballpoint"]).toBe("#2337c6");
    expect(previewVariables(DEFAULT_THEME)["--radius-card"]).toBe("0.75rem");
  });

  it("offers only presets that pass their own contrast rule", () => {
    for (const key of [DESIGN_KEYS.brandColor, DESIGN_KEYS.highlightColor, DESIGN_KEYS.bandColor]) {
      const definition = def(key);
      if (definition.kind !== "color") throw new Error("expected colour");
      for (const preset of definition.presets) {
        expect(settingGuardMessage(key, preset.value, preview), `${key} ${preset.label}`).toBeNull();
      }
    }
  });
});

describe("design settings", () => {
  it("defaults to the original design", () => {
    const { design } = resolvePlatformSettings([]);
    expect(design).toMatchObject({
      brandColor: "#2337c6",
      cornerStyle: "soft",
      announcementOn: false,
      heroHeadline: "",
      homeFaq: true,
    });
  });

  it("blocks colours people couldn't read", () => {
    expect(settingGuardMessage(DESIGN_KEYS.brandColor, "#ddf54a", preview)).toMatch(/too light/);
    expect(settingGuardMessage(DESIGN_KEYS.highlightColor, "#2337c6", preview)).toMatch(/too dark/);
    expect(settingGuardMessage(DESIGN_KEYS.bandColor, "#e9ecfb", preview)).toMatch(/too light/);
  });

  it("accepts site paths and https links only", () => {
    expect(isSafeLink("/classes")).toBe(true);
    expect(isSafeLink("https://itakitaa.com/x")).toBe(true);
    expect(isSafeLink("")).toBe(true);
    for (const bad of ["//evil.com", "javascript:alert(1)", "http://x.com", "classes", "/a b"]) {
      expect(isSafeLink(bad)).toBe(false);
    }
    expect(() => parseSettingInput(def(DESIGN_KEYS.announcementLink), "javascript:alert(1)")).toThrow();
  });

  it("keeps text to one clean line within the limit", () => {
    expect(parseSettingInput(def(DESIGN_KEYS.announcementText), "  Exam\nseason  offer ")).toBe(
      "Exam season offer",
    );
    expect(() => parseSettingInput(def(DESIGN_KEYS.heroHighlight), "x".repeat(41))).toThrow(/under 40/);
    expect(() => parseSettingInput(def(DESIGN_KEYS.cornerStyle), "pill")).toThrow(/Sharp, Soft, Round/);
  });

  it("needs a message before the announcement bar can go on", () => {
    const { design } = resolvePlatformSettings([]);
    expect(crossSettingGuardMessage({ ...design, announcementOn: true })).toMatch(/message/);
    expect(crossSettingGuardMessage({ ...design, announcementOn: true, announcementText: "Hi" })).toBeNull();
  });

  it("keeps design and settings on separate pages", () => {
    const design = definitionsForPage("design").map((d) => d.key);
    const settings = definitionsForPage("settings").map((d) => d.key);
    expect(design).toContain(DESIGN_KEYS.brandColor);
    expect(settings).not.toContain(DESIGN_KEYS.brandColor);
    expect(design).not.toContain("commission.oneOnOnePercent");
  });
});

function fakeClient() {
  const upsert = vi.fn().mockResolvedValue({});
  const createAudit = vi.fn().mockResolvedValue({});
  const tx = { platformSetting: { upsert }, auditLog: { create: createAudit } };
  const client = {
    user: { findUnique: vi.fn().mockResolvedValue({ role: "ADMIN" }) },
    platformSetting: { findMany: vi.fn().mockResolvedValue([]) },
    $transaction: vi.fn(async (fn: (t: typeof tx) => Promise<unknown>) => fn(tx)),
  };
  return { client, upsert, createAudit };
}

describe("publishing a design", () => {
  it("writes every changed value with one audit row each, in one transaction", async () => {
    const { client, upsert, createAudit } = fakeClient();
    const results = await updatePlatformSettings(
      {
        adminId: "a1",
        page: "design",
        reason: "Exam season look",
        values: {
          [DESIGN_KEYS.brandColor]: "#0F766E",
          [DESIGN_KEYS.announcementOn]: true,
          [DESIGN_KEYS.announcementText]: "Midterm classes are open",
          [DESIGN_KEYS.cornerStyle]: "soft",
        },
      },
      { client: client as never, guard: preview },
    );
    expect(results.filter((r) => r.changed).map((r) => r.key)).toEqual([
      DESIGN_KEYS.brandColor,
      DESIGN_KEYS.announcementOn,
      DESIGN_KEYS.announcementText,
    ]);
    expect(client.$transaction).toHaveBeenCalledTimes(1);
    expect(upsert).toHaveBeenCalledTimes(3);
    expect(createAudit).toHaveBeenCalledTimes(3);
    expect(upsert.mock.calls[0][0].update.value).toBe("#0f766e");
  });

  it("writes nothing if any value fails", async () => {
    const { client, upsert } = fakeClient();
    await expect(
      updatePlatformSettings(
        {
          adminId: "a1",
          page: "design",
          reason: "Try",
          values: { [DESIGN_KEYS.brandColor]: "#0f766e", [DESIGN_KEYS.highlightColor]: "#111111" },
        },
        { client: client as never, guard: preview },
      ),
    ).rejects.toMatchObject({ code: "SETTING_BLOCKED" });
    await expect(
      updatePlatformSettings(
        { adminId: "a1", page: "design", reason: "Try", values: { [DESIGN_KEYS.announcementOn]: true } },
        { client: client as never, guard: preview },
      ),
    ).rejects.toMatchObject({ code: "SETTING_BLOCKED" });
    expect(upsert).not.toHaveBeenCalled();
  });

  it("refuses non-design keys from the Design page", async () => {
    const { client } = fakeClient();
    await expect(
      updatePlatformSettings(
        { adminId: "a1", page: "design", reason: "Sneaky", values: { "commission.oneOnOnePercent": 5 } },
        { client: client as never, guard: preview },
      ),
    ).rejects.toMatchObject({ code: "UNKNOWN_SETTING" });
  });
});

describe("themed illustrations", () => {
  it("uses the static file for the original colours", async () => {
    const { illustrationSrc } = await import("@/lib/illustrations");
    expect(illustrationSrc("hero-study", null)).toBe("/illustrations/hero-study.svg");
    expect(illustrationSrc("hero-study", { brand: "#2337C6", highlight: "#ddf54a" })).toBe(
      "/illustrations/hero-study.svg",
    );
  });

  it("points at the recolouring route for a new palette", async () => {
    const { illustrationSrc } = await import("@/lib/illustrations");
    expect(illustrationSrc("doodles", { brand: "#0F766E", highlight: "#ddf54a" })).toBe(
      "/api/illustrations/doodles?b=0f766e&h=ddf54a",
    );
  });

  it("swaps only the two source colours", async () => {
    const { recolorIllustration } = await import("@/lib/illustrations");
    const svg = '<path fill="#2337C6"/><path fill="#DDF54A"/><path fill="#141A33"/>';
    expect(recolorIllustration(svg, { brand: "#0f766e", highlight: "#fde047" })).toBe(
      '<path fill="#0F766E"/><path fill="#FDE047"/><path fill="#141A33"/>',
    );
  });

  it("only knows the illustrations that exist", async () => {
    const { isIllustrationName } = await import("@/lib/illustrations");
    expect(isIllustrationName("hero-study")).toBe(true);
    expect(isIllustrationName("../../etc/passwd")).toBe(false);
    expect(isIllustrationName("constructor")).toBe(false);
  });
});
