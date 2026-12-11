import { readFile } from "node:fs/promises";
import path from "node:path";
import { normalizeHex } from "@/lib/color";
import { isIllustrationName, recolorIllustration } from "@/lib/illustrations";

/**
 * Serves an illustration in the colours the Design section picked (D060).
 * The colours are in the URL, so each response never changes and can be
 * cached for a year; a new colour is a new URL.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ name: string }> },
) {
  const { name } = await params;
  const url = new URL(request.url);
  const brand = normalizeHex(url.searchParams.get("b"));
  const highlight = normalizeHex(url.searchParams.get("h"));
  if (!isIllustrationName(name) || !brand || !highlight) {
    return new Response("Not found", { status: 404 });
  }
  const file = path.join(process.cwd(), "public", "illustrations", `${name}.svg`);
  const svg = await readFile(file, "utf8");
  return new Response(recolorIllustration(svg, { brand, highlight }), {
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
