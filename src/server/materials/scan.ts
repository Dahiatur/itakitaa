import { unzipSync, strFromU8 } from "fflate";
import {
  detectChatFlags,
  findContactSpans,
  type DetectedFlag,
} from "@/lib/flags";

/**
 * Reads the text out of an uploaded class material and checks it with the
 * same rules as chat (D066, D067). Images can't be read, so the tutor's
 * "no contact details" tick covers them.
 */

export type MaterialScan =
  | { status: "unreadable"; reason: string }
  | {
      status: "scanned";
      /** Phone numbers and emails block the upload. */
      hold: DetectedFlag[];
      /** Links and app names are allowed but flagged for the team. */
      flags: DetectedFlag[];
    };

/** True when the bytes really are the type the file claims to be. */
export function looksLikeMaterial(contentType: string, data: Uint8Array): boolean {
  if (data.length < 12) return false;
  const head = (start: number, end: number) =>
    Buffer.from(data.subarray(start, end)).toString("latin1");

  if (contentType === "application/pdf") return head(0, 5) === "%PDF-";
  if (contentType.includes("openxmlformats")) return head(0, 4) === "PK\u0003\u0004";
  if (contentType === "image/jpeg") {
    return data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff;
  }
  if (contentType === "image/png") return head(1, 4) === "PNG";
  if (contentType === "image/webp") {
    return head(0, 4) === "RIFF" && head(8, 12) === "WEBP";
  }
  return false;
}

function xmlText(xml: string): string {
  return xml
    .replace(/<\/(w:p|a:p|w:tr)>/g, "\n")
    .replace(/<w:tab\/>|<a:tab\/>/g, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

/** Hyperlink targets live in the .rels files, not the visible text. */
function relationshipTargets(xml: string): string[] {
  return [...xml.matchAll(/Target="([^"]+)"[^>]*TargetMode="External"/g)].map(
    (match) => match[1].replace(/&amp;/g, "&"),
  );
}

const OFFICE_PARTS =
  /^(word\/(document|header\d*|footer\d*|footnotes|endnotes|comments)\.xml|ppt\/(slides\/slide\d+|notesSlides\/notesSlide\d+)\.xml|docProps\/core\.xml)$/;
const OFFICE_RELS = /^(word|ppt\/slides|ppt\/notesSlides)\/_rels\/.+\.rels$/;

/** Unzipped size cap, so a zip bomb can't exhaust memory. */
const MAX_UNZIPPED_BYTES = 80 * 1024 * 1024;

export function officeText(data: Uint8Array): string {
  let total = 0;
  const files = unzipSync(data, {
    filter: (file) => {
      const wanted = OFFICE_PARTS.test(file.name) || OFFICE_RELS.test(file.name);
      if (!wanted) return false;
      total += file.originalSize;
      if (total > MAX_UNZIPPED_BYTES) {
        throw new Error("Document is too large to read.");
      }
      return true;
    },
  });

  const parts: string[] = [];
  for (const [name, bytes] of Object.entries(files)) {
    const xml = strFromU8(bytes);
    if (name.endsWith(".rels")) parts.push(...relationshipTargets(xml));
    else parts.push(xmlText(xml));
  }
  return parts.join("\n");
}

export async function pdfText(data: Uint8Array): Promise<string> {
  const { getDocumentProxy, extractText, extractLinks } = await import("unpdf");
  const pdf = await getDocumentProxy(new Uint8Array(data));
  const [{ text }, { links }] = await Promise.all([
    extractText(pdf, { mergePages: true }),
    extractLinks(pdf),
  ]);
  return `${text}\n${links.join("\n")}`;
}

/**
 * Splits flags into ones that hold the file from students until an admin
 * releases it (phone, email) and ones the team only reviews (D068).
 */
export function judgeMaterialText(text: string): MaterialScan {
  const flags = detectChatFlags(text);
  const hasPhoneOrEmail = findContactSpans(text).some(
    (span) => span.kind === "phone" || span.kind === "email",
  );
  return {
    status: "scanned",
    hold: hasPhoneOrEmail
      ? flags.filter((flag) => flag.type === "PHONE_NUMBER" || flag.type === "EMAIL")
      : [],
    flags: flags.filter(
      (flag) => flag.type !== "PHONE_NUMBER" && flag.type !== "EMAIL",
    ),
  };
}

export async function scanMaterial(
  contentType: string,
  data: Uint8Array,
): Promise<MaterialScan> {
  if (contentType.startsWith("image/")) {
    return { status: "unreadable", reason: "image" };
  }
  try {
    const text =
      contentType === "application/pdf" ? await pdfText(data) : officeText(data);
    return judgeMaterialText(text);
  } catch {
    return { status: "unreadable", reason: "could not read the file" };
  }
}

/**
 * Phone numbers and emails in the file's contents or its name, one flag per
 * type. Any of them holds the file, images included (D068).
 */
export function materialHoldFlags(scan: MaterialScan, fileName: string): DetectedFlag[] {
  // Without the extension, so "Lecture @ BUET.pdf" doesn't read as an address.
  const named = judgeMaterialText(fileName.replace(/\.[^.]+$/, ""));
  const all = [scan, named].flatMap((s) => (s.status === "scanned" ? s.hold : []));
  return all.filter((flag, i) => all.findIndex((other) => other.type === flag.type) === i);
}

/** One line for the team: what the scan found. */
export function scanSummary(scan: MaterialScan, nameFlags: DetectedFlag[] = []): string {
  if (nameFlags.length > 0) {
    const names = nameFlags.map((flag) => `${flag.type.toLowerCase().replace("_", " ")} "${flag.matchedText.slice(0, 60)}"`);
    return `${scanSummary(scan)}. Held for: ${names.join(", ")}`;
  }
  if (scan.status === "unreadable") {
    return scan.reason === "image"
      ? "Image: not scanned, check it by eye"
      : "Not scanned: the file couldn't be read";
  }
  const found = [...scan.hold, ...scan.flags];
  if (found.length === 0) return "Scanned: nothing found";
  return `Scanned: ${found
    .map((flag) => `${flag.type.toLowerCase().replace("_", " ")} "${flag.matchedText.slice(0, 60)}"`)
    .join(", ")}`;
}
