"use client";

import type { CSSProperties } from "react";
import { ArrowRight, MagnifyingGlass, Star } from "@phosphor-icons/react";
import { cx } from "@/components/kit/cx";
import { normalizeHex } from "@/lib/color";
import { DEFAULT_THEME, previewVariables, type ThemeChoices } from "@/lib/theme";
import type { DesignFieldValue } from "./DesignEditor";

const DEFAULT_HEADLINE = "Stuck on a course? Learn it from a senior who";
const DEFAULT_HIGHLIGHT = "already passed it.";
const DEFAULT_SUBHEADING =
  "Learn from verified university seniors, one-on-one or in small groups on Google Meet.";

const toneClass: Record<string, string> = {
  brand: "bg-ballpoint text-white",
  ink: "bg-ink text-white",
  highlight: "bg-highlighter text-ink",
};

/**
 * A small, self-contained copy of the site's key pieces, styled by the
 * draft theme through CSS variables on its own wrapper, so it never inherits
 * the live theme.
 */
export function DesignPreview({ design }: { design: Record<string, DesignFieldValue> }) {
  const pick = (field: keyof ThemeChoices) => {
    const value = String(design[field] ?? DEFAULT_THEME[field]);
    if (field === "cornerStyle") return value;
    return normalizeHex(value) ?? DEFAULT_THEME[field];
  };
  const theme: ThemeChoices = {
    brandColor: pick("brandColor"),
    highlightColor: pick("highlightColor"),
    bandColor: pick("bandColor"),
    cornerStyle: pick("cornerStyle") as ThemeChoices["cornerStyle"],
  };
  const style = previewVariables(theme) as CSSProperties;

  const customHeadline = String(design.heroHeadline ?? "") !== "";
  const headline = customHeadline ? String(design.heroHeadline) : DEFAULT_HEADLINE;
  const highlight = customHeadline
    ? String(design.heroHighlight ?? "")
    : String(design.heroHighlight || DEFAULT_HIGHLIGHT);
  const subheading = String(design.heroSubheading || DEFAULT_SUBHEADING);
  const announcement = design.announcementOn === true && String(design.announcementText ?? "") !== "";

  return (
    <div
      style={style}
      className="overflow-hidden rounded-card border border-rule bg-paper text-ink shadow-card"
    >
      {announcement ? (
        <p
          className={cx(
            "flex items-center justify-center gap-1 px-3 py-1.5 text-center text-xs font-semibold",
            toneClass[String(design.announcementTone)] ?? toneClass.brand,
          )}
        >
          {String(design.announcementText)}
          {design.announcementLink ? <ArrowRight aria-hidden size={12} weight="bold" /> : null}
        </p>
      ) : null}

      <div className="flex items-center justify-between border-b-2 border-margin/70 px-4 py-2.5">
        <span className="font-display text-lg font-extrabold text-ballpoint">itakitaa</span>
        <span className="flex items-center gap-3 text-xs text-muted">
          <span className="hidden sm:inline">Tutors</span>
          <span className="hidden sm:inline">Classes</span>
          <span className="rounded-card bg-ballpoint px-2.5 py-1 font-semibold text-white">Sign up</span>
        </span>
      </div>

      <div className="bg-paper px-4 pb-5 pt-4">
        <p className="font-display text-xl font-bold leading-tight text-balance">
          {headline}
          {highlight ? (
            <>
              {" "}
              <mark className="hl">{highlight}</mark>
            </>
          ) : null}
        </p>
        <p className="mt-2 text-xs leading-5 text-muted">{subheading}</p>
        <div className="mt-3 flex items-center gap-2 rounded-card border-[1.5px] border-rule bg-paper px-3 py-2 text-xs text-muted">
          <MagnifyingGlass aria-hidden size={14} /> Search a course, e.g. CSE 101
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <span className="rounded-card bg-ballpoint px-3 py-1.5 text-xs font-semibold text-white">
            Find a tutor
          </span>
          <span className="rounded-card border-[1.5px] border-ballpoint bg-paper px-3 py-1.5 text-xs font-semibold text-ballpoint">
            Group classes
          </span>
        </div>
      </div>

      <div className="px-4 pb-4">
        <div className="rounded-card border border-rule bg-paper p-3">
          <div className="flex items-center gap-2">
            <span className="flex size-8 items-center justify-center rounded-full bg-ballpoint-soft text-xs font-bold text-ballpoint-dark">
              NR
            </span>
            <div className="min-w-0">
              <p className="text-xs font-semibold">Nafisa R. · CSE, 4th year</p>
              <p className="flex items-center gap-1 text-[11px] text-muted">
                <Star aria-hidden size={11} weight="fill" className="text-ballpoint" /> 4.9 · ৳300/hour
              </p>
            </div>
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <span className="rounded-full bg-ballpoint-soft px-2 py-0.5 text-[11px] font-semibold text-ballpoint-dark">
              Uni email checked
            </span>
            <span className="rounded-full bg-highlighter-soft px-2 py-0.5 text-[11px] font-semibold text-highlighter-ink">
              New tutor
            </span>
          </div>
        </div>
      </div>

      <div className="blueprint-grid px-4 py-4 text-white">
        <p className="font-display text-base font-bold">Exam season group classes</p>
        <p className="text-xs text-white/75">3–10 students per class, on Google Meet.</p>
        <span className="mt-2 inline-block rounded-card bg-highlighter px-3 py-1.5 text-xs font-semibold text-ink">
          See classes
        </span>
      </div>
    </div>
  );
}
