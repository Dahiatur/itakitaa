import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getR2PrivateBucket } from "@/lib/env";
import { createUploadTicket } from "@/server/storage";
import { materialDownloadUrl, materialUploadTicket } from "@/server/storage/materials";

beforeEach(() => {
  vi.stubEnv("STORAGE_DRIVER", "r2");
  vi.stubEnv("R2_ACCOUNT_ID", "acct");
  vi.stubEnv("R2_ACCESS_KEY_ID", "key");
  vi.stubEnv("R2_SECRET_ACCESS_KEY", "secret");
  vi.stubEnv("R2_BUCKET", "media");
  vi.stubEnv("R2_PRIVATE_BUCKET", "private");
  vi.stubEnv("R2_PUBLIC_BASE_URL", "https://pub.example.test");
});
afterEach(() => vi.unstubAllEnvs());

const material = {
  key: "class-materials/u1/a.pdf",
  contentType: "application/pdf",
  size: 1234,
  localUploadUrl: "/local",
};

describe("R2 uploads (D083)", () => {
  it("signs a PUT for media that fixes type and size and never overwrites", async () => {
    const ticket = await createUploadTicket({
      userId: "u1",
      kind: "photo",
      contentType: "image/png",
      size: 2048,
    });
    const url = new URL(ticket.uploadUrl);
    expect(url.origin).toBe("https://acct.r2.cloudflarestorage.com");
    expect(url.pathname).toBe(`/media/${ticket.key}`);
    expect(url.searchParams.get("X-Amz-SignedHeaders")).toBe(
      "content-length;content-type;host;if-none-match",
    );
    expect(ticket.headers).toEqual({ "Content-Type": "image/png", "If-None-Match": "*" });
    expect(ticket.previewUrl).toBe(`https://pub.example.test/${ticket.key}`);
  });

  it("keeps class materials in the private bucket", () => {
    const upload = materialUploadTicket(material);
    expect(new URL(upload.uploadUrl).pathname).toBe(`/private/${material.key}`);
    const download = materialDownloadUrl(material.key, "notes.pdf")!;
    expect(new URL(download).pathname).toBe(`/private/${material.key}`);
  });

  it.each(["", "media"])("never falls back to the public bucket (%j)", (bucket) => {
    vi.stubEnv("R2_PRIVATE_BUCKET", bucket);
    expect(getR2PrivateBucket()).toBeNull();
    expect(() => materialUploadTicket(material)).toThrow(/paused/);
    expect(() => materialDownloadUrl(material.key, "notes.pdf")).toThrow(/paused/);
  });
});
