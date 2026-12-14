import { ImageResponse } from "next/og";
import { normalizeHex } from "@/lib/color";
import { WORDMARK_PATH } from "@/lib/wordmark";

/**
 * The wordmark as a PNG for emails (D064). Mail apps like Gmail don't show
 * SVG, so this renders the same path the site uses, in the colour from the
 * URL (`?c=000000`). Each colour is its own URL, so it caches for a year.
 */
const WIDTH = 584; // 2x of the 146px shown in emails
const HEIGHT = Math.round((WIDTH * 330) / 1461);

export async function GET(request: Request) {
  const color = normalizeHex(new URL(request.url).searchParams.get("c"));
  if (!color) return new Response("Not found", { status: 404 });

  const response = new ImageResponse(
    (
      <div style={{ display: "flex", width: WIDTH, height: HEIGHT }}>
        <svg width={WIDTH} height={HEIGHT} viewBox="0 0 1461 330" fill={color}>
          <path fillRule="evenodd" d={WORDMARK_PATH} />
        </svg>
      </div>
    ),
    { width: WIDTH, height: HEIGHT },
  );
  response.headers.set("Cache-Control", "public, max-age=31536000, immutable");
  return response;
}
