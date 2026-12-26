import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import {
  buildMaterialKey,
  cleanMaterialFileName,
  isOwnedMaterialKey,
  materialContentType,
  validateMaterial,
} from "@/lib/materials";
import {
  judgeMaterialText,
  looksLikeMaterial,
  materialHoldFlags,
  officeText,
  pdfText,
  scanMaterial,
} from "@/server/materials/scan";

const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const PPTX = "application/vnd.openxmlformats-officedocument.presentationml.presentation";

function docx(body: string, links: string[] = []) {
  return zipSync({
    "[Content_Types].xml": strToU8("<Types/>"),
    "word/document.xml": strToU8(
      `<w:document><w:body><w:p><w:r><w:t>${body}</w:t></w:r></w:p></w:body></w:document>`,
    ),
    "word/_rels/document.xml.rels": strToU8(
      `<Relationships>${links
        .map((link, i) => `<Relationship Id="r${i}" Target="${link}" TargetMode="External"/>`)
        .join("")}</Relationships>`,
    ),
  });
}

/** A one-page PDF with one line of text, enough for the text extractor. */
function pdf(text: string): Uint8Array {
  const stream = `BT /F1 12 Tf 72 720 Td (${text}) Tj ET`;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let out = "%PDF-1.4\n";
  const offsets: number[] = [];
  objects.forEach((body, i) => {
    offsets.push(out.length);
    out += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xref = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets) out += `${String(offset).padStart(10, "0")} 00000 n \n`;
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return strToU8(out);
}

describe("contact details in file names", () => {
  const image = { status: "unreadable", reason: "image" } as const;

  it("holds an image named with a phone number or email", () => {
    expect(materialHoldFlags(image, "call 01712345678.jpg").map((f) => f.type)).toEqual(["PHONE_NUMBER"]);
    expect(materialHoldFlags(image, "rafi@gmail.com.png").map((f) => f.type)).toEqual(["EMAIL"]);
    expect(materialHoldFlags(image, "Week 3 limits.png")).toEqual([]);
  });

  it("keeps one flag per type across contents and name", () => {
    const scan = judgeMaterialText("Call 01812345678");
    expect(materialHoldFlags(scan, "01712345678.pdf")).toHaveLength(1);
  });
});

describe("material rules", () => {
  it("accepts PDF, Office and images, using the extension when the type is missing", () => {
    expect(materialContentType({ type: "", name: "Week 3.PPTX" })).toBe(PPTX);
    expect(materialContentType({ type: "application/pdf", name: "x" })).toBe("application/pdf");
    expect(materialContentType({ type: "application/msword", name: "old.doc" })).toBeNull();
    expect(validateMaterial({ type: "application/pdf", name: "a.pdf", size: 21 * 1024 * 1024 })).toMatch(/under 20 MB/);
    expect(validateMaterial({ type: "text/html", name: "a.html", size: 10 })).toMatch(/PDF/);
    expect(validateMaterial({ type: "image/png", name: "a.png", size: 10 })).toBeNull();
  });

  it("builds keys only the uploading tutor owns", () => {
    const key = buildMaterialKey({
      tutorUserId: "tutor1",
      id: "3f2b8a0e-1c2d-4e5f-8a9b-0c1d2e3f4a5b",
      contentType: "application/pdf",
    });
    expect(key).toBe("class-materials/tutor1/3f2b8a0e-1c2d-4e5f-8a9b-0c1d2e3f4a5b.pdf");
    expect(isOwnedMaterialKey(key, "tutor1")).toBe(true);
    expect(isOwnedMaterialKey(key, "tutor2")).toBe(false);
    expect(isOwnedMaterialKey("class-materials/tutor1/../x.pdf", "tutor1")).toBe(false);
  });

  it("cleans file names", () => {
    expect(cleanMaterialFileName('Week 3: "Limits"/notes.pdf', "application/pdf")).toBe(
      "Week 3 Limits notes.pdf",
    );
    expect(cleanMaterialFileName(".pdf", "application/pdf")).toBe("class-material.pdf");
  });
});

describe("material scanning", () => {
  it("checks the bytes match the claimed type", () => {
    expect(looksLikeMaterial("application/pdf", pdf("hello"))).toBe(true);
    expect(looksLikeMaterial("application/pdf", docx("hello"))).toBe(false);
    expect(looksLikeMaterial(DOCX, docx("hello"))).toBe(true);
  });

  it("reads Word text and hyperlink targets", () => {
    const text = officeText(docx("Limits &amp; continuity", ["https://wa.me/8801712345678"]));
    expect(text).toContain("Limits & continuity");
    expect(text).toContain("https://wa.me/8801712345678");
  });

  it("reads PDF text", async () => {
    expect(await pdfText(pdf("Chapter 4 call 01712345678"))).toContain("01712345678");
  });

  it("blocks phone numbers and emails, flags links, passes clean files", async () => {
    const blocked = await scanMaterial("application/pdf", pdf("Call me 01712345678"));
    expect(blocked).toMatchObject({ status: "scanned", hold: [{ type: "PHONE_NUMBER" }] });

    expect(judgeMaterialText("write to rafi@gmail.com")).toMatchObject({
      hold: [{ type: "EMAIL" }],
    });

    const linked = await scanMaterial(DOCX, docx("See the video", ["https://youtube.com/watch?v=1"]));
    expect(linked).toMatchObject({ status: "scanned", hold: [], flags: [{ type: "LINK" }] });

    const clean = await scanMaterial(DOCX, docx("Limits and continuity, page 4"));
    expect(clean).toEqual({ status: "scanned", hold: [], flags: [] });
  });

  it("does not try to read images", async () => {
    expect(await scanMaterial("image/png", new Uint8Array(20))).toEqual({
      status: "unreadable",
      reason: "image",
    });
  });
});
