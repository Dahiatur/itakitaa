import { describe, expect, it } from "vitest";
import {
  MEGABYTE,
  PHOTO_MAX_BYTES,
  VIDEO_MAX_BYTES,
  buildMediaKey,
  isOwnedMediaKey,
  isSafeMediaKey,
  uploadKindFromKey,
  validateUpload,
} from "@/lib/upload-rules";
import { looksLikeAllowedFile } from "@/server/storage/verify";

describe("upload rules", () => {
  it("accepts normal photos and videos", () => {
    expect(
      validateUpload("photo", { type: "image/jpeg", size: 400 * 1024 }),
    ).toBeNull();
    expect(
      validateUpload("photo", { type: "image/webp", size: 2 * MEGABYTE }),
    ).toBeNull();
    expect(
      validateUpload("video", { type: "video/mp4", size: 10 * MEGABYTE }),
    ).toBeNull();
  });

  it("rejects a 51 MB video", () => {
    const result = validateUpload("video", {
      type: "video/mp4",
      size: 51 * MEGABYTE,
    });
    expect(result).toContain("50 MB");
  });

  it("accepts exactly 50 MB", () => {
    expect(
      validateUpload("video", { type: "video/mp4", size: VIDEO_MAX_BYTES }),
    ).toBeNull();
  });

  it("rejects oversized photos", () => {
    expect(
      validateUpload("photo", { type: "image/png", size: PHOTO_MAX_BYTES + 1 }),
    ).toContain("5 MB");
  });

  it("rejects text/html and documents", () => {
    expect(
      validateUpload("photo", { type: "text/html", size: 200 }),
    ).toContain("JPG");
    expect(
      validateUpload("video", { type: "text/html", size: 200 }),
    ).toContain("MP4");
    expect(
      validateUpload("video", { type: "application/pdf", size: 200 }),
    ).toContain("MP4");
  });

  it("rejects empty files and missing types", () => {
    expect(validateUpload("photo", { type: "image/jpeg", size: 0 })).toBeTruthy();
    expect(validateUpload("video", { type: "", size: 10 })).toBeTruthy();
  });

  it("scopes media keys to the owner and kind", () => {
    const key = buildMediaKey({
      userId: "user_1",
      kind: "photo",
      contentType: "image/jpeg",
      id: "abc",
    });
    expect(key).toBe("tutor-media/user_1/photo/abc.jpg");
    expect(isOwnedMediaKey(key, "user_1", "photo")).toBe(true);
    expect(isOwnedMediaKey(key, "user_2", "photo")).toBe(false);
    expect(isOwnedMediaKey(key, "user_1", "video")).toBe(false);
    expect(uploadKindFromKey(key, "user_1")).toBe("photo");
  });

  it("rejects traversal and unsupported extensions", () => {
    expect(isSafeMediaKey("../secrets.jpg")).toBe(false);
    expect(isSafeMediaKey("tutor-media/user_1/photo/../x.jpg")).toBe(false);
    expect(
      isOwnedMediaKey("tutor-media/user_1/photo/abc.html", "user_1", "photo"),
    ).toBe(false);
  });
});

describe("file signature checks", () => {
  function bytes(values: number[]): Buffer {
    return Buffer.from(values);
  }

  it("recognises JPEG, PNG, and WebP", () => {
    expect(looksLikeAllowedFile("photo", bytes([0xff, 0xd8, 0xff, 0, 0, 0, 0, 0, 0, 0, 0, 0]))).toBe(true);
    expect(
      looksLikeAllowedFile(
        "photo",
        Buffer.concat([
          Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
          Buffer.alloc(8),
        ]),
      ),
    ).toBe(true);
    expect(
      looksLikeAllowedFile(
        "photo",
        Buffer.concat([
          Buffer.from("RIFF"),
          Buffer.alloc(4),
          Buffer.from("WEBP"),
        ]),
      ),
    ).toBe(true);
  });

  it("rejects an HTML file pretending to be a photo", () => {
    const html = Buffer.from("<!doctype html><html><body>hi</body></html>");
    expect(looksLikeAllowedFile("photo", html)).toBe(false);
    expect(looksLikeAllowedFile("video", html)).toBe(false);
  });

  it("recognises MP4 and WebM", () => {
    expect(
      looksLikeAllowedFile(
        "video",
        Buffer.concat([Buffer.alloc(4), Buffer.from("ftypisom"), Buffer.alloc(8)]),
      ),
    ).toBe(true);
    expect(
      looksLikeAllowedFile(
        "video",
        Buffer.concat([
          Buffer.from([0x1a, 0x45, 0xdf, 0xa3]),
          Buffer.alloc(16),
        ]),
      ),
    ).toBe(true);
  });
});
