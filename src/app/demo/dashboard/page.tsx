import Link from "next/link";
import { DateTime } from "luxon";
import { ChatCircleText, Clock, Receipt, Star, VideoCamera } from "@phosphor-icons/react/dist/ssr";
import { sampleOpenCohorts, sampleTutorBySlug } from "@/server/demo/sample-content";
import { formatTaka } from "@/lib/format";
import { DemoFooter, DemoHeader } from "@/components/demo/Chrome";
import { SampleTag } from "@/components/demo/Bits";
import { shortUni } from "@/components/demo/data";

export const metadata = { title: "Dashboard · Demo redesign" };

export default function DemoDashboard() {
  const now = DateTime.now().setZone("Asia/Dhaka");
  const nabila = sampleTutorBySlug("sample-nabila")!;
  const rahat = sampleTutorBySlug("sample-rahat")!;
  const farzana = sampleTutorBySlug("sample-farzana")!;
  const seat = sampleOpenCohorts({ take: 1 })[0];
  const next = now.plus({ days: 1 }).set({ hour: 20, minute: 0 });
  const pending = now.plus({ days: 3 }).set({ hour: 19, minute: 0 });
  const seatAt = DateTime.fromJSDate(seat.startAt).setZone("Asia/Dhaka");

  return (
    <>
      <DemoHeader current="/demo/dashboard" />
      <div className="mx-auto max-w-[1240px] px-5 pt-8 md:px-8 md:pt-12">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h1 className="fw-display text-[2.8rem] md:text-[4rem]">Your sessions</h1>
          <SampleTag />
        </div>
        <p className="mt-2 text-[16px] text-[var(--ink-soft)]">Signed in as Tahmid R. (sample student)</p>
      </div>

      <div className="mx-auto mt-8 grid max-w-[1240px] gap-10 px-5 md:px-8 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-10">
          {/* Next session */}
          <section aria-labelledby="next">
            <h2 id="next" className="fw-label mb-3">Next session</h2>
            <article className="stub flex flex-col bg-[var(--marigold)] sm:flex-row">
              <div className="flex-1 p-5 md:p-7">
                <p className="text-[14px] font-semibold">Confirmed · payment held by itakitaa</p>
                <p className="fw-display mt-2 text-[2.3rem] md:text-[2.8rem]">EEE 101 with {nabila.name}</p>
                <p className="mt-1 text-[15px]">Electrical Circuits I · {shortUni(nabila.university)}</p>
                <div className="mt-5 flex flex-wrap gap-3">
                  <span className="fw-btn" aria-disabled="true">
                    <VideoCamera weight="bold" aria-hidden /> Join opens 10 min before
                  </span>
                  <Link href="#" className="fw-btn" data-tone="ghost">
                    <ChatCircleText weight="bold" aria-hidden /> Message {nabila.name.split(" ")[0]}
                  </Link>
                </div>
              </div>
              <div className="stub-perf flex items-center justify-between gap-4 border-t-2 border-dashed border-[var(--ink)] p-5 sm:w-[170px] sm:flex-col sm:justify-center sm:border-t-0 sm:text-center">
                <p className="fw-display text-[1.3rem]">{next.toFormat("cccc")}</p>
                <p className="fw-display fw-num text-[3.4rem] leading-none">{next.toFormat("d")}</p>
                <p className="fw-display text-[1.3rem]">{next.toFormat("LLL · h a")}</p>
              </div>
            </article>
          </section>

          {/* Needs attention */}
          <section aria-labelledby="pending">
            <h2 id="pending" className="fw-label mb-3">Waiting on our team</h2>
            <article className="stub flex flex-col gap-4 p-5 sm:flex-row sm:items-center md:p-6">
              <Receipt size={32} weight="bold" aria-hidden className="shrink-0" />
              <div className="flex-1">
                <p className="text-[17px] font-semibold">
                  CSE 201 with {rahat.name} · {pending.toFormat("ccc d LLL, h:mm a")}
                </p>
                <p className="mt-1 text-[15px] text-[var(--ink-soft)]">
                  We received your bKash transaction ID for {formatTaka(rahat.hourlyRate)}. Our team
                  confirms payments within 12 hours, and we&apos;ll email you the Meet link.
                </p>
              </div>
              <span className="fw-stamp self-start sm:self-center">Under review</span>
            </article>
          </section>

          {/* Group class seat */}
          <section aria-labelledby="seat">
            <h2 id="seat" className="fw-label mb-3">Group class seat</h2>
            <article className="stub flex flex-col sm:flex-row">
              <div className="flex-1 p-5 md:p-6">
                <p className="text-[17px] font-semibold">{seat.title}</p>
                <p className="mt-1 text-[15px] text-[var(--ink-soft)]">
                  {seatAt.toFormat("cccc d LLL, h:mm a")} · {seat.durationMinutes} min · with {seat.tutor.name}
                </p>
                <p className="mt-3 text-[15px]">
                  {seat.seats.taken} of {seat.capacity} seats taken. The class will run.
                </p>
              </div>
              <div className="stub-perf flex items-center justify-between gap-2 border-t-2 border-dashed border-[var(--ink)] p-5 sm:w-[170px] sm:flex-col sm:justify-center sm:border-t-0 sm:text-center">
                <p className="text-[13px] font-semibold">Seat 3, you paid</p>
                <p className="fw-display fw-num text-[2.2rem] leading-none">{formatTaka(seat.seatPrice)}</p>
              </div>
            </article>
          </section>
        </div>

        <aside className="space-y-10">
          <section aria-labelledby="review">
            <h2 id="review" className="fw-label mb-3">Rate your last session</h2>
            <div className="stub p-5">
              <p className="text-[16px] font-semibold">MAT 101 with {farzana.name}</p>
              <p className="mt-1 text-[14px] text-[var(--ink-soft)]">Completed on Monday</p>
              <div className="mt-4 flex gap-1.5" role="group" aria-label="Rating">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button key={n} type="button" className="flex size-11 items-center justify-center border-2 border-[var(--ink)] hover:bg-[var(--marigold)]" aria-label={`${n} out of 5`}>
                    <Star weight="bold" size={20} aria-hidden />
                  </button>
                ))}
              </div>
            </div>
          </section>

          <section aria-labelledby="money">
            <h2 id="money" className="fw-label mb-3">Payments</h2>
            <div className="receipt !pt-4">
              <div className="text-[15px]">
                <div className="receipt-row"><span>EEE 101 · Nabila C.</span><span className="font-semibold">{formatTaka(nabila.hourlyRate)} held</span></div>
                <div className="receipt-row"><span>CSE 201 · Rahat K.</span><span className="font-semibold">{formatTaka(rahat.hourlyRate)} in review</span></div>
                <div className="receipt-row"><span>Group class seat</span><span className="font-semibold">{formatTaka(seat.seatPrice)} held</span></div>
                <div className="receipt-row"><span>MAT 101 · Farzana A.</span><span className="font-semibold">{formatTaka(farzana.hourlyRate)} paid out</span></div>
              </div>
            </div>
          </section>

          <section aria-labelledby="help">
            <h2 id="help" className="fw-label mb-3">Need help?</h2>
            <p className="flex gap-2 text-[15px] text-[var(--ink-soft)]">
              <Clock size={20} aria-hidden className="mt-0.5 shrink-0" />
              If something goes wrong with a session, report it from the booking within 12 hours and
              your payment stays on hold while we look into it.
            </p>
          </section>
        </aside>
      </div>
      <DemoFooter />
    </>
  );
}
