import { describe, expect, it } from "vitest";
import { inviteExpiry, inviteState } from "@/server/services/admin-team-service";
import { adminInviteEmail } from "@/lib/email/team-emails";
import { isAdminPath } from "@/components/layout/PublicChrome";
import { acceptAdminInviteSchema, adminInviteSchema } from "@/lib/validation/admin";
import { ADMIN_NAV } from "@/config/admin-nav";

const now = new Date("2026-12-22T08:00:00Z");

describe("admin invites (D082)", () => {
  it("runs out after 3 days", () => {
    expect(inviteExpiry(now).toISOString()).toBe("2026-12-25T08:00:00.000Z");
  });

  it("names each invite state, with used and cancelled winning over expiry", () => {
    const base = { expiresAt: inviteExpiry(now), acceptedAt: null, revokedAt: null };
    expect(inviteState(base, now)).toBe("PENDING");
    expect(inviteState(base, new Date("2026-12-25T08:00:00Z"))).toBe("EXPIRED");
    expect(inviteState({ ...base, acceptedAt: now }, new Date("2027-01-10"))).toBe("ACCEPTED");
    expect(inviteState({ ...base, revokedAt: now }, now)).toBe("REVOKED");
  });

  it("escapes the inviter's name in the email", () => {
    const email = adminInviteEmail({ inviterName: "<b>Rafi</b>", role: "FINANCE", url: "https://x.test/join-team?token=abc", days: 3 });
    expect(email.html).not.toContain("<b>Rafi</b>");
    expect(email.html).toContain("Finance");
    expect(email.text).toContain("https://x.test/join-team?token=abc");
  });

  it("lower-cases invite emails and only takes the four roles", () => {
    expect(adminInviteSchema.parse({ email: " Rafi@Example.TEST ", role: "SUPPORT" }).email).toBe("rafi@example.test");
    expect(adminInviteSchema.safeParse({ email: "rafi@example.test", role: "ADMIN" }).success).toBe(false);
  });

  it("asks invited admins for a 12-character password", () => {
    const token = "a".repeat(64);
    expect(acceptAdminInviteSchema.safeParse({ token, name: "Rafi", password: "short-pass1" }).success).toBe(false);
    expect(acceptAdminInviteSchema.safeParse({ token, name: "Rafi", password: "a-long-enough-one" }).success).toBe(true);
  });

  it("puts Team in the admin nav for owners", () => {
    const team = ADMIN_NAV.flatMap((g) => g.items).find((item) => item.href === "/admin/team");
    expect(team?.permission).toBe("team.manage");
  });
});

describe("admin layout (D082)", () => {
  it("hides the public menu and footer only under /admin", () => {
    expect(isAdminPath("/admin")).toBe(true);
    expect(isAdminPath("/admin/team")).toBe(true);
    expect(isAdminPath("/administrator")).toBe(false);
    expect(isAdminPath("/search")).toBe(false);
  });
});
