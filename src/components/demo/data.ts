/**
 * Demo-only helpers for the handbill-wall redesign (/demo). Tutors, classes and
 * reviews come from the labelled sample content (D052). Slot times and the
 * dashboard bookings below are synthetic and exist only for this demo.
 */
import { DateTime } from "luxon";
import type { PublicTutorSearchResult } from "@/server/services/search-service";

export type Paper = "marigold" | "rani-soft" | "mint" | "sky" | "bond";

const PAPERS: Paper[] = ["sky", "mint", "rani-soft", "marigold", "bond"];
const TILTS = [-1.6, 1.2, -0.8, 1.8, -1.2, 0.9, -2, 1.4];

function hash(text: string): number {
  let h = 0;
  for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
}

export function paperFor(slug: string): Paper {
  return PAPERS[hash(slug) % PAPERS.length];
}

export function tiltFor(slug: string, index = 0): number {
  return TILTS[(hash(slug) + index) % TILTS.length];
}

export function shortUni(university: string | null): string {
  if (!university) return "";
  const known: Record<string, string> = {
    "Shahjalal University of Science and Technology": "SUST",
    "Bangladesh University of Engineering and Technology": "BUET",
    "University of Dhaka": "DU",
    "North South University": "NSU",
    "BRAC University": "BRACU",
    "Chittagong University of Engineering and Technology": "CUET",
    "Jahangirnagar University": "JU",
    "Islamic University of Technology": "IUT",
  };
  return known[university] ?? university;
}

export type DemoSlot = { id: string; label: string; long: string };

/** Synthetic upcoming times for a sample tutor, in Bangladesh time. */
export function demoSlots(slug: string, count = 4): DemoSlot[] {
  const start = DateTime.now().setZone("Asia/Dhaka").startOf("day");
  const hours = [17, 19, 20, 21, 16, 18];
  const seed = hash(slug);
  const out: DemoSlot[] = [];
  for (let i = 0; out.length < count && i < 14; i++) {
    if ((seed >> i) % 3 === 0) continue;
    const at = start.plus({ days: i + 1, hours: hours[(seed + i) % hours.length] });
    out.push({
      id: `${slug}-${at.toISO()}`,
      label: at.toFormat("ccc h a"),
      long: at.toFormat("cccc d LLL, h:mm a"),
    });
  }
  return out;
}

export function firstName(name: string): string {
  return name.split(" ")[0];
}

export function courseCodes(tutor: PublicTutorSearchResult): string[] {
  return tutor.courses.map((c) => c.universityCode ?? c.courseName);
}
