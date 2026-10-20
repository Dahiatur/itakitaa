import type { UploadKind } from "@/lib/upload-rules";

/**
 * Rejects files whose bytes do not match the extension they claim. A text/html
 * file renamed to .jpg must not end up being served as a profile photo.
 */
export function looksLikeAllowedFile(
  kind: UploadKind,
  buffer: Buffer,
): boolean {
  if (!buffer || buffer.length < 12) return false;

  if (kind === "photo") {
    const isJpeg =
      buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    const isPng =
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a;
    const isWebp =
      buffer.toString("ascii", 0, 4) === "RIFF" &&
      buffer.toString("ascii", 8, 12) === "WEBP";

    return isJpeg || isPng || isWebp;
  }

  const brand = buffer.toString("ascii", 4, 8);
  const isIsoMedia = brand === "ftyp";
  const isWebm =
    buffer[0] === 0x1a &&
    buffer[1] === 0x45 &&
    buffer[2] === 0xdf &&
    buffer[3] === 0xa3;

  return isIsoMedia || isWebm;
}
