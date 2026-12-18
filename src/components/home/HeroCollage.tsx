import {
  CheckCircle,
  ShieldCheck,
  Tag,
} from "@phosphor-icons/react/dist/ssr";
import { cx, Illustration } from "@/components/kit";
import { MAX_HOURLY_RATE, MIN_HOURLY_RATE } from "@/lib/validation/tutor";

/**
 * The hero's right side: the study drawing with a loose stack of cards in
 * front of it. The cards state how itakitaa works (steps, tutor checks,
 * prices, the refund rule), all taken from the real rules. Each card
 * straightens, lifts and comes to the front on hover. Phones show the
 * drawing and the price card only.
 */
export function HeroCollage() {
  return (
    <div className="relative mx-auto h-[23rem] w-full max-w-[32rem] sm:h-[37rem]">
      {/* Back layer: the drawing of two students studying (D054). */}
      <div className="absolute inset-x-0 top-0">
        <Illustration name="hero-study" priority className="w-full" />
      </div>

      {/* How it works, in three steps. */}
      <div className="parallax absolute left-0 top-[43%] z-10 hidden w-[52%] hover:z-30 sm:block [--drift:-40px]">
        <div className={cx(card, "tape border border-rule bg-paper p-4 [--tilt:-3deg]")}>
          <p className="text-[0.6875rem] font-bold uppercase tracking-[0.14em] text-margin">
            Before the exam
          </p>
          <ol className="mt-2 space-y-1.5 text-small font-semibold">
            <li>1. Find your course</li>
            <li>
              2. Pay with <span className="rounded bg-highlighter px-1">bKash</span>
            </li>
            <li>3. Learn on Google Meet</li>
          </ol>
        </div>
      </div>

      {/* What we check before a tutor goes live. */}
      <div className="parallax absolute right-0 top-[45%] z-10 hidden w-[50%] hover:z-30 sm:block [--drift:-80px]">
        <div className={cx(card, "tape border border-rule bg-paper p-4 [--tilt:2deg]")}>
          <p className="font-display text-[1.0625rem] font-bold leading-tight">
            Every tutor is checked
          </p>
          <ul className="mt-2 space-y-1.5 text-[0.8125rem] font-semibold">
            {["University email", "Demo video reviewed", "Photo and profile"].map(
              (item) => (
                <li key={item} className="flex items-center gap-1.5">
                  <CheckCircle aria-hidden weight="fill" className="size-4 shrink-0 text-ballpoint" />
                  {item}
                </li>
              ),
            )}
          </ul>
        </div>
      </div>

      {/* What it costs. */}
      <div className="parallax absolute bottom-[2%] right-0 z-20 w-[66%] hover:z-30 sm:bottom-0 sm:left-[6%] sm:right-auto sm:w-[56%] [--drift:-110px]">
        <div
          className={cx(
            card,
            "shimmer relative overflow-hidden bg-matte p-4 text-white [--glow:rgb(0_0_0/0.4)] [--tilt:2.5deg]",
          )}
        >
          <p className="flex items-center gap-1.5 text-[0.8125rem] font-semibold text-highlighter">
            <Tag aria-hidden weight="bold" className="size-4" />
            One-on-one sessions
          </p>
          <p className="mt-1.5 font-display text-[1.75rem] font-bold leading-none">
            ৳{MIN_HOURLY_RATE}
            <span className="text-[0.9375rem] font-semibold text-white/60"> to ৳{MAX_HOURLY_RATE} an hour</span>
          </p>
          <p className="mt-2 text-[0.8125rem] text-white/70">
            Each senior sets their own rate. Group classes cost less per seat.
          </p>
        </div>
      </div>

      {/* The refund promise. */}
      <div className="parallax absolute bottom-[7%] right-0 z-10 hidden w-[38%] hover:z-30 sm:block [--drift:-60px]">
        <div className={cx(card, "tape bg-highlighter p-3.5 text-ink [--tilt:-4deg]")}>
          <ShieldCheck aria-hidden weight="fill" className="size-6 text-ballpoint" />
          <p className="mt-1.5 text-small font-bold leading-snug">
            Full refund if your tutor doesn&apos;t show up.
          </p>
        </div>
      </div>
    </div>
  );
}

/** Shared by every card: tilted at rest, straight and lifted on hover. */
const card =
  "tilt rounded-[1.1rem] shadow-lift transition-[transform,translate,box-shadow] duration-300 ease-out hover:-translate-y-2 hover:shadow-[0_22px_40px_-18px_rgb(20_26_51/0.45)] hover:[--tilt:0deg]";
