import Link from "next/link";
import { notFound } from "next/navigation";
import { PlayCircle, Star } from "@phosphor-icons/react/dist/ssr";
import { formatTaka, shouldShowRating } from "@/lib/format";
import { SAMPLE_TUTORS, sampleOpenCohorts, sampleTutorBySlug } from "@/server/demo/sample-content";
import { DemoFooter, DemoHeader } from "@/components/demo/Chrome";
import { Flyer, SampleTag, Sheen, Stamp } from "@/components/demo/Bits";
import { TearTabs } from "@/components/demo/TearTabs";
import { ClassFlyer } from "@/components/demo/ClassFlyer";
import { demoSlots, firstName, paperFor, shortUni } from "@/components/demo/data";

export function generateStaticParams() {
  return SAMPLE_TUTORS.map((t) => ({ slug: t.slug }));
}

export default async function DemoTutor({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const tutor = sampleTutorBySlug(slug);
  if (!tutor) notFound();
  const slots = demoSlots(tutor.slug, 6);
  const classes = sampleOpenCohorts({ tutorId: tutor.id });
  const name = firstName(tutor.name);
  const showRating = shouldShowRating(tutor.ratingCount);

  return (
    <>
      <DemoHeader current="/demo/search" />
      <div className="mx-auto max-w-[1240px] px-5 pt-6 md:px-8 md:pt-10">
        <Link href="/demo/search" className="text-[15px] font-semibold underline">
          Back to all tutors
        </Link>
      </div>

      <section className="mx-auto mt-6 grid max-w-[1240px] items-start gap-10 px-5 md:px-8 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-14">
        {/* The tutor's handbill */}
        <Flyer as="article" paper={paperFor(tutor.slug)} tilt={-0.8} index={0} className="sheen flex flex-col">
          <Sheen />
          <div className="px-6 pt-9 pb-6 md:px-11 md:pt-12">
            <div className="flex items-start justify-between gap-3">
              <h1 className="fw-display text-[3.6rem] md:text-[6rem]">{tutor.name}</h1>
              <SampleTag />
            </div>
            <p className="mt-3 text-[16px] font-semibold opacity-85">
              {tutor.department} · Year {tutor.year} · {tutor.university}
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Stamp>Uni email checked</Stamp>
              <Stamp>Demo reviewed</Stamp>
            </div>

            <h2 className="fw-label mt-9">Teaches</h2>
            <ul className="mt-3 border-t-2 border-current">
              {tutor.courses.map((c) => (
                <li key={c.courseName} className="flex items-baseline justify-between gap-4 border-b-2 border-current py-2.5">
                  <span className="fw-display text-[1.7rem] md:text-[2.1rem]">{c.universityCode ?? c.courseName}</span>
                  <span className="text-right text-[15px]">{c.courseName}</span>
                </li>
              ))}
            </ul>

            <p className="mt-7 max-w-[40rem] text-[17px] leading-relaxed">{tutor.bio}</p>

            <div className="mt-7 flex aspect-video max-w-[26rem] items-center justify-center bg-[var(--ink)] text-white">
              <span className="flex items-center gap-3">
                <PlayCircle size={44} weight="fill" aria-hidden />
                <span className="fw-label text-[1.1rem]">2-minute demo lesson</span>
              </span>
            </div>
          </div>
          <p className="fw-label px-6 pb-2 md:px-11">Tear off a time</p>
          <TearTabs slots={slots} tutorName={tutor.name} href={`/demo/tutors/${tutor.slug}#book`} />
        </Flyer>

        {/* Book: the receipt */}
        <aside id="book" className="lg:sticky lg:top-6">
          <div className="receipt">
            <p className="fw-display text-[2.2rem]">Book {name}</p>
            <p className="mt-1 text-[15px] text-[var(--ink-soft)]">One hour on Google Meet</p>
            <p className="mt-4 leading-none">
              <span className="fw-display fw-num text-[3.4rem]">{formatTaka(tutor.hourlyRate)}</span>
              <span className="text-[15px]"> per hour</span>
            </p>
            <fieldset className="mt-5">
              <legend className="fw-label mb-2.5">Pick a time</legend>
              <div className="grid grid-cols-2 gap-2">
                {slots.slice(0, 4).map((s, i) => (
                  <label key={s.id} className="flex min-h-12 cursor-pointer items-center justify-center border-2 border-[var(--ink)] px-2 text-center text-[14px] font-semibold has-[:checked]:bg-[var(--ink)] has-[:checked]:text-white">
                    <input type="radio" name="slot" defaultChecked={i === 0} className="sr-only" />
                    {s.long.replace(/^(\w{3})\w*/, "$1")}
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="mt-5 text-[15px]">
              <div className="receipt-row"><span>Session fee</span><span className="font-semibold">{formatTaka(tutor.hourlyRate)}</span></div>
              <div className="receipt-row"><span>Paid with</span><span className="font-semibold">bKash Send Money</span></div>
              <div className="receipt-row"><span>Held until</span><span className="font-semibold">After the session</span></div>
            </div>
            <span className="fw-btn mt-5 w-full" data-tone="rani" aria-disabled="true">
              Book this time
            </span>
            <p className="mt-3 text-[13px] text-[var(--ink-soft)]">
              Sample tutor: booking is switched off in this demo. If a tutor doesn&apos;t attend, you
              receive a full refund plus ৳20.
            </p>
          </div>
        </aside>
      </section>

      {/* Reviews: notes pasted under the flyer */}
      <section className="mx-auto mt-20 max-w-[1240px] px-5 md:px-8">
        <h2 className="fw-display text-[2.6rem] md:text-[3.4rem]">
          {showRating ? (
            <>
              {tutor.ratingAvg.toFixed(1)} <Star weight="fill" className="inline align-[-0.05em]" aria-label="out of 5" /> from {tutor.ratingCount} students
            </>
          ) : (
            "What students say"
          )}
        </h2>
        <p className="mt-2 text-[15px] text-[var(--ink-soft)]">
          {tutor.sessionsCompleted} sessions taught. Only students who completed a session can leave a review.
        </p>
        <div className="mt-8 grid gap-7 md:grid-cols-3">
          {tutor.reviews.map((r, i) => (
            <Flyer key={r.id} paper="bond" tilt={[-1.4, 1, -0.6][i % 3]} className="px-5 pt-6 pb-5">
              <p className="fw-label flex items-center gap-1" aria-label={`${r.rating} out of 5`}>
                {Array.from({ length: r.rating }, (_, k) => (
                  <Star key={k} weight="fill" size={16} aria-hidden />
                ))}
              </p>
              <p className="mt-3 text-[16px] leading-relaxed">“{r.comment}”</p>
              <p className="mt-4 text-[13px] text-[var(--ink-soft)]">
                {r.reviewerName} · {r.courseName}
              </p>
            </Flyer>
          ))}
        </div>
      </section>

      {classes.length ? (
        <section className="mx-auto mt-20 max-w-[1240px] px-5 md:px-8">
          <h2 className="fw-display text-[2.6rem] md:text-[3.4rem]">{name}&apos;s group classes</h2>
          <div className="mt-8 grid gap-8 md:grid-cols-2">
            {classes.map((c, i) => (
              <ClassFlyer key={c.id} cohort={c} index={i} />
            ))}
          </div>
        </section>
      ) : null}

      <p className="mx-auto mt-10 max-w-[1240px] px-5 text-[13px] text-[var(--ink-soft)] md:px-8">
        {shortUni(tutor.university)} email verified by itakitaa. Sample profile for the demo.
      </p>
      <DemoFooter />
    </>
  );
}
