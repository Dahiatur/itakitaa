import { afterEach, describe, expect, it } from "vitest";
import { isLoginCodeRequired } from "@/server/services/phone-verification-service";
import {
  PHONE_CODE_LENGTH,
  generatePhoneCode,
  hashPhoneCode,
  isPhoneCodeCoolingDown,
  maskPhone,
  phoneCodeExpiry,
  phoneCodeMatches,
} from "@/lib/phone-verification";

describe("phone verification rules", () => {
  it("generates six-digit codes, keeping leading zeros", () => {
    for (let i = 0; i < 200; i += 1) {
      expect(generatePhoneCode()).toMatch(new RegExp(`^\\d{${PHONE_CODE_LENGTH}}$`));
    }
  });

  it("matches only the right code for the right user", () => {
    const hash = hashPhoneCode("user-a", "012345");
    expect(phoneCodeMatches("user-a", "012345", hash)).toBe(true);
    expect(phoneCodeMatches("user-a", "012346", hash)).toBe(false);
    expect(phoneCodeMatches("user-b", "012345", hash)).toBe(false);
  });

  it("expires codes after ten minutes", () => {
    const now = new Date("2026-12-10T09:00:00Z");
    expect(phoneCodeExpiry(now).toISOString()).toBe("2026-12-10T09:10:00.000Z");
  });

  it("enforces a sixty-second resend cooldown", () => {
    const now = new Date("2026-12-10T09:01:00Z");
    expect(isPhoneCodeCoolingDown(null, now)).toBe(false);
    expect(isPhoneCodeCoolingDown(new Date("2026-12-10T09:00:30Z"), now)).toBe(true);
    expect(isPhoneCodeCoolingDown(new Date("2026-12-10T09:00:00Z"), now)).toBe(false);
  });

  it("masks the middle of the number", () => {
    expect(maskPhone("01712345678")).toBe("017••••5678");
  });
});

describe("who needs a login code", () => {
  afterEach(() => {
    delete process.env.PHONE_VERIFICATION;
  });

  it("asks nobody while the mode is off", () => {
    expect(isLoginCodeRequired("STUDENT")).toBe(false);
  });

  it("asks only students when signup_and_login is on", () => {
    process.env.PHONE_VERIFICATION = "signup_and_login";
    expect(isLoginCodeRequired("STUDENT")).toBe(true);
    expect(isLoginCodeRequired("TUTOR")).toBe(false);
    expect(isLoginCodeRequired("ADMIN")).toBe(false);
  });
});
