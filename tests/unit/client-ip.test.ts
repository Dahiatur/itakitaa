import { describe, expect, it } from "vitest";
import { clientIp } from "@/lib/client-ip";

const from = (headers: Record<string, string>) => (name: string) => headers[name];

describe("visitor address for rate limits (D100)", () => {
  it("uses the address Vercel sets, and ignores a Cloudflare header a visitor could fake", () => {
    expect(clientIp(from({ "x-forwarded-for": "1.1.1.1, 2.2.2.2", "cf-connecting-ip": "9.9.9.9" }), false)).toBe("1.1.1.1");
    expect(clientIp(from({ "x-real-ip": "3.3.3.3" }), false)).toBe("3.3.3.3");
    expect(clientIp(from({}), false)).toBeNull();
  });

  it("uses Cloudflare's own header there, never the one a visitor can fake", () => {
    expect(clientIp(from({ "x-forwarded-for": "9.9.9.9", "cf-connecting-ip": "1.1.1.1" }), true)).toBe("1.1.1.1");
    expect(clientIp(from({ "x-forwarded-for": "9.9.9.9" }), true)).toBeNull();
  });
});
