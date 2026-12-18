/**
 * Flyer paper and tilt for a card (D075). Deterministic per key so a tutor or
 * class keeps the same sheet everywhere.
 */
const PAPERS = ["bg-flyer-sky", "bg-flyer-mint", "bg-flyer-rani", "bg-flyer-marigold"] as const;
const TILTS = ["-1.4deg", "1.1deg", "-0.7deg", "1.6deg", "-1.9deg", "0.8deg"] as const;

function hash(text: string): number {
  let h = 0;
  for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
}

export function flyerPaper(key: string): (typeof PAPERS)[number] {
  return PAPERS[hash(key) % PAPERS.length];
}

export function flyerTilt(key: string): string {
  return TILTS[hash(key) % TILTS.length];
}
