import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api";
import { adminHealthAlerts } from "@/server/services/admin-overview-service";
import {
  createUploadTicket,
  getMediaUrl,
  requireStorageDriver,
  storageDriver,
} from "@/server/storage";
import { materialDownloadUrl, materialUploadTicket } from "@/server/storage/materials";

const KEY = "tutor-media/user_1/avatar/abc.jpg";

function useR2(overrides: Record<string, string> = {}) {
  const env = {
    STORAGE_DRIVER: "r2",
    R2_ACCOUNT_ID: "acc",
    R2_ACCESS_KEY_ID: "key",
    R2_SECRET_ACCESS_KEY: "secret",
    R2_BUCKET: "itakitaa-media",
    R2_PUBLIC_BASE_URL: "https://media.example.test",
    ...overrides,
  };
  for (const [name, value] of Object.entries(env)) vi.stubEnv(name, value);
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("file storage that isn't set up (D079)", () => {
  it("shows no photo instead of crashing the page", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    useR2({ R2_BUCKET: "" });
    expect(storageDriver()).toBeNull();
    expect(getMediaUrl(KEY)).toBeNull();
  });

  it("treats an unknown driver the same way", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubEnv("STORAGE_DRIVER", "floppy");
    expect(getMediaUrl(KEY)).toBeNull();
  });

  it("pauses uploads with a warm 503", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    useR2({ R2_SECRET_ACCESS_KEY: "" });
    const upload = createUploadTicket({
      userId: "user_1",
      kind: "photo",
      contentType: "image/jpeg",
      size: 1000,
    });
    await expect(upload).rejects.toMatchObject({ status: 503, code: "STORAGE_UNAVAILABLE" });
    expect(() =>
      materialUploadTicket({ key: "class-materials/u/x.pdf", contentType: "application/pdf", size: 10, localUploadUrl: "/x" }),
    ).toThrow(ApiError);
    expect(() => materialDownloadUrl("class-materials/u/x.pdf", "x.pdf")).toThrow(ApiError);
    expect(() => requireStorageDriver()).toThrow("File uploads are paused");
  });

  it("uses the public R2 address once everything is set", () => {
    useR2();
    expect(storageDriver()).toBe("r2");
    expect(getMediaUrl(KEY)).toBe(`https://media.example.test/${KEY}`);
  });

  it("keeps the local disk in development", () => {
    vi.stubEnv("STORAGE_DRIVER", "local");
    expect(getMediaUrl(KEY)).toBe(`/api/media/${KEY}`);
  });

  it("puts a storage warning at the top of the admin overview", () => {
    const alerts = adminHealthAlerts({
      settings: { sampleContent: false, phoneVerification: true },
      counts: { overduePayments: 1, underFilledCohorts: 0 },
      production: true,
      storageReady: false,
    });
    expect(alerts.map((a) => a.id)).toEqual(["storage-not-ready", "overdue-payments"]);
  });
});
