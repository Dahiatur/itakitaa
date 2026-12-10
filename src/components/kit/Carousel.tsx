"use client";

import { CaretLeft, CaretRight } from "@phosphor-icons/react";
import { Children, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { cx } from "./cx";

/**
 * Swipeable row of cards on native scroll-snap: touch scrolling stays native
 * and smooth on low-end phones, with arrow buttons for mouse users. No
 * autoplay (it fights the reader and wastes battery).
 */
export function Carousel({
  label,
  children,
  itemClassName = "w-[78%] sm:w-[46%] lg:w-[31%]",
  tone = "light",
  className,
}: {
  label: string;
  children: ReactNode;
  /** Width of each slide; the next card should peek so people know to swipe. */
  itemClassName?: string;
  tone?: "light" | "dark";
  className?: string;
}) {
  const track = useRef<HTMLUListElement>(null);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);

  const update = useCallback(() => {
    const el = track.current;
    if (!el) return;
    setAtStart(el.scrollLeft <= 4);
    setAtEnd(el.scrollLeft + el.clientWidth >= el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    update();
    const el = track.current;
    if (!el) return;
    el.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      el.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [update]);

  function page(direction: 1 | -1) {
    const el = track.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: direction * el.clientWidth * 0.85, behavior: reduce ? "auto" : "smooth" });
  }

  const buttonClass = cx(
    "flex size-11 items-center justify-center rounded-full border transition-[opacity,background-color,transform] active:scale-95 disabled:pointer-events-none disabled:opacity-30",
    tone === "dark"
      ? "border-white/25 text-white hover:bg-white/10"
      : "border-rule bg-paper text-ink hover:bg-panel",
  );

  return (
    <div className={cx("relative", className)} role="region" aria-roledescription="carousel" aria-label={label}>
      <ul
        ref={track}
        className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-4 px-4 -my-4 py-4 pb-8 -mb-6 sm:-mx-6 sm:scroll-px-6 sm:px-6"
      >
        {Children.map(children, (child, i) => (
          <li key={i} className={cx("shrink-0 snap-start", itemClassName)}>
            {child}
          </li>
        ))}
      </ul>
      <div className="mt-3 hidden justify-end gap-2 md:flex">
        <button type="button" className={buttonClass} onClick={() => page(-1)} disabled={atStart} aria-label="Previous">
          <CaretLeft aria-hidden weight="bold" className="size-4" />
        </button>
        <button type="button" className={buttonClass} onClick={() => page(1)} disabled={atEnd} aria-label="Next">
          <CaretRight aria-hidden weight="bold" className="size-4" />
        </button>
      </div>
    </div>
  );
}
