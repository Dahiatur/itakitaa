import { afterEach, describe, expect, it, vi } from "vitest";
import type { ErrorEvent } from "@sentry/nextjs";
import {
  baseSentryOptions,
  getMonitoringEnvironment,
  scrubEvent,
  scrubText,
} from "@/lib/monitoring";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("monitoring switch", () => {
  it("stays off without a DSN, so dev, CI and tests send nothing", () => {
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", "");
    const options = baseSentryOptions();
    expect(options.enabled).toBe(false);
    expect(options.dsn).toBeUndefined();
  });

  it("turns on with a DSN and never sends default PII or traces", () => {
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", " https://key@o1.ingest.sentry.io/2 ");
    const options = baseSentryOptions();
    expect(options.enabled).toBe(true);
    expect(options.dsn).toBe("https://key@o1.ingest.sentry.io/2");
    expect(options.sendDefaultPii).toBe(false);
    expect(options.tracesSampleRate).toBe(0);
  });

  it("labels events with the Vercel environment so previews can be filtered", () => {
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "preview");
    expect(getMonitoringEnvironment()).toBe("preview");
  });
});

describe("scrubbing personal details", () => {
  it("masks emails and Bangladeshi phone numbers", () => {
    expect(
      scrubText("Send to rahim.k@example.test or 01712345678 / +8801812345678"),
    ).toBe("Send to [email] or [phone] / [phone]");
  });

  it("cleans messages, exceptions, user and request data", () => {
    const event = {
      type: undefined,
      message: "Login failed for nadia@example.test",
      exception: { values: [{ type: "Error", value: "bKash 01912345678 rejected" }] },
      user: { id: "u_1", email: "nadia@example.test", ip_address: "1.2.3.4" },
      request: {
        url: "https://itakitaa.vercel.app/api/cron/tick?secret=abc",
        query_string: "secret=abc",
        cookies: { session: "x" },
        data: { password: "hunter2" },
      },
    } as unknown as ErrorEvent;

    const result = scrubEvent(event);

    expect(result.message).toBe("Login failed for [email]");
    expect(result.exception?.values?.[0].value).toBe("bKash [phone] rejected");
    expect(result.user).toEqual({ id: "u_1" });
    expect(result.request?.url).toBe("https://itakitaa.vercel.app/api/cron/tick");
    expect(result.request?.query_string).toBeUndefined();
    expect(result.request?.cookies).toBeUndefined();
    expect(result.request?.data).toBeUndefined();
  });
});
