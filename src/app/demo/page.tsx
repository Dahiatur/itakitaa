import Link from "next/link";
import { ArrowRight, HandCoins, ShieldCheck, Timer } from "@phosphor-icons/react/dist/ssr";
import { sampleCourseShowcase, sampleFeaturedTutors, sampleOpenCohorts } from "@/server/demo/sample-content";
import { DemoFooter, DemoHeader } from "@/components/demo/Chrome";
import { Flyer, Sheen } from "@/components/demo/Bits";
import { TutorFlyer } from "@/components/demo/TutorFlyer";
import { ClassFlyer } from "@/components/demo/ClassFlyer";
import { CourseSearch } from "@/components/demo/CourseSearch";

export default function DemoHome() {
  const tutors = sampleFeaturedTutors(6);
  const classes = sampleOpenCohorts({ take: 3 });
  const courses = sampleCourseShowcase(14);

  return (
    <>
      <DemoHeader />

      {/* The wall */}
      <section className="relative mx-auto max-w-[1240px] px-5 pt-8 md:px-8 md:pt-12">
        <OldFlyers />
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-0">
          <Flyer paper="marigold" tilt={-1.2} index={0} className="sheen z-10 px-6 pt-9 pb-7 md:px-10 md:pt-12 md:pb-10 lg:mr-[-40px]">
            <Sheen />
            <h1 className="fw-display text-[3.3rem] sm:text-[4.6rem] lg:text-[5.6rem]">
              Stuck on a course? A senior who aced it can teach you.
            </h1>
            <p className="mt-5 max-w-[34rem] text-[17px] leading-relaxed text-[var(--ink-soft)]">
              One-hour sessions on Google Meet with verified students from your university. Pay
              with bKash. We hold the money until your session takes place.
            </p>
            <div className="mt-7 max-w-[38rem]">
              <CourseSearch />
            </div>
            <div className="mt-5 flex flex-wrap gap-2">
              {["EEE 101", "CSE 201", "MAT 101", "PHY 101"].map((c) => (
                <Link key={c} href={`/demo/search?q=${encodeURIComponent(c)}`} className="fw-chip !min-h-9 !text-[14px]">
                  {c}
                </Link>
              ))}
            </div>
          </Flyer>

          {/* desktop: flyers pasted over the edge of the handbill */}
          <div className="relative hidden min-h-[760px] lg:block">
            <div className="absolute top-2 left-[70px] w-[340px]">
              <TutorFlyer tutor={tutors[0]} index={1} />
            </div>
            <div className="absolute top-[370px] left-[310px] w-[300px]">
              <TutorFlyer tutor={tutors[1]} index={2} tabs={3} />
            </div>
          </div>
        </div>
      </section>

      {/* phone + tablet: tutor flyers peek in a row */}
      <section aria-label="Tutors" className="lg:hidden">
        <div className="rail -mt-1">
          {tutors.slice(0, 4).map((t, i) => (
            <div key={t.id} className="w-[82vw] max-w-[340px] pt-3">
              <TutorFlyer tutor={t} index={i + 1} />
            </div>
          ))}
        </div>
      </section>

      {/* Money */}
      <section className="mx-auto mt-16 max-w-[1240px] px-5 md:mt-24 md:px-8">
        <div className="grid items-center gap-10 md:grid-cols-[1fr_400px] md:gap-16">
          <div>
            <h2 className="fw-display text-[2.8rem] md:text-[4rem]">Your money waits until the session happens.</h2>
            <p className="mt-5 max-w-[36rem] text-[17px] leading-relaxed text-[var(--ink-soft)]">
              You send the fee to itakitaa, not to the tutor. Our team confirms it, the tutor
              gets your Meet link, and they are paid only after the session.
            </p>
            <ul className="mt-8 grid gap-5 sm:grid-cols-3">
              <Point icon={<Timer size={26} weight="bold" />} title="15 minutes" text="Your time is held while you pay." />
              <Point icon={<ShieldCheck size={26} weight="bold" />} title="12 hours" text="Our team confirms your bKash payment." />
              <Point icon={<HandCoins size={26} weight="bold" />} title="Full refund + ৳20" text="If your tutor doesn't attend." />
            </ul>
          </div>
          <div className="rotate-[1.4deg]">
            <div className="receipt">
              <p className="fw-display text-center text-[1.6rem]">itakitaa receipt</p>
              <p className="mb-3 text-center text-[13px] text-[var(--ink-soft)]">Sample booking</p>
              <div className="text-[15px]">
                <Row k="Tutor" v="Nabila C. · SUST" />
                <Row k="Course" v="EEE 101" />
                <Row k="When" v="Sun, 8:00 PM" />
                <Row k="Sent by bKash" v="৳300" strong />
                <Row k="Status" v="Held by itakitaa" />
                <Row k="Released to tutor" v="After the session" />
              </div>
              <p className="mt-4 text-center">
                <span className="fw-stamp">Money held</span>
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Group classes */}
      <section className="mt-20 md:mt-28">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-end justify-between gap-4 px-5 md:px-8">
          <h2 className="fw-display max-w-[40rem] text-[2.8rem] md:text-[4rem]">Exam close? Join a small group class.</h2>
          <Link href="/demo/classes" className="fw-btn" data-tone="ghost">
            All classes <ArrowRight weight="bold" aria-hidden />
          </Link>
        </div>
        <p className="mx-auto mt-4 max-w-[1240px] px-5 text-[17px] text-[var(--ink-soft)] md:px-8">
          Three to ten students, one tutor. The earlier you join, the less you pay.
        </p>
        <div className="rail md:mx-auto md:grid md:max-w-[1240px] md:grid-cols-3 md:gap-7 md:overflow-visible md:px-8">
          {classes.map((c, i) => (
            <div key={c.id} className="w-[86vw] max-w-[380px] pt-3 md:w-auto md:max-w-none">
              <ClassFlyer cohort={c} index={i} />
            </div>
          ))}
        </div>
      </section>

      {/* Courses */}
      <section className="mx-auto mt-16 max-w-[1240px] px-5 md:px-8">
        <h2 className="fw-display text-[2.2rem] md:text-[2.8rem]">Find your course</h2>
        <div className="mt-5 flex flex-wrap gap-2.5">
          {courses.map((c) => (
            <Link key={c.label} href={`/demo/search?q=${encodeURIComponent(c.label)}`} className="fw-chip">
              {c.label}
            </Link>
          ))}
        </div>
      </section>

      {/* Tutor call */}
      <section className="mx-auto mt-20 max-w-[1240px] px-5 md:mt-28 md:px-8">
        <Flyer paper="rani" tilt={-0.6} className="grid gap-6 px-6 py-10 md:grid-cols-[1fr_auto] md:items-end md:px-12 md:py-14">
          <div>
            <h2 className="fw-display text-[2.8rem] md:text-[4.4rem]">Got an A in it? Teach it.</h2>
            <p className="mt-4 max-w-[34rem] text-[17px] text-white/90">
              Set your own hours and rate between ৳150 and ৳350. Sign up with your university email,
              record a short demo, and our team reviews your profile.
            </p>
          </div>
          <Link href="/for-tutors" className="fw-btn self-start md:self-end">
            Become a tutor <ArrowRight weight="bold" aria-hidden />
          </Link>
        </Flyer>
      </section>

      <DemoFooter />
    </>
  );
}

function Point({ icon, title, text }: { icon: React.ReactNode; title: string; text: string }) {
  return (
    <li className="border-t-2 border-[var(--ink)] pt-3">
      <span aria-hidden>{icon}</span>
      <p className="fw-display mt-2 text-[1.6rem]">{title}</p>
      <p className="text-[15px] text-[var(--ink-soft)]">{text}</p>
    </li>
  );
}

function Row({ k, v, strong }: { k: string; v: string; strong?: boolean }) {
  return (
    <div className="receipt-row">
      <span className="text-[var(--ink-soft)]">{k}</span>
      <span className={strong ? "fw-display text-[1.4rem] leading-none" : "font-semibold"}>{v}</span>
    </div>
  );
}

/** Faded remnants of older handbills pasted underneath: the wall's own texture. */
function OldFlyers() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 hidden overflow-visible lg:block">
      <div className="absolute top-[10px] left-[-60px] h-[300px] w-[220px] rotate-[-7deg] bg-[var(--sky)] opacity-35">
        <p className="fw-display p-4 text-[3.4rem] text-[var(--sky-ink)]">Tuition</p>
      </div>
      <div className="absolute top-[820px] right-[-40px] h-[220px] w-[230px] rotate-[5deg] bg-[var(--bond)] opacity-60">
        <p className="fw-display p-4 text-[2.6rem] text-black/25">Math, physics, chemistry</p>
        <div className="absolute inset-x-0 bottom-0 flex h-16 border-t border-dashed border-black/20">
          <span className="flex-1 border-r border-dashed border-black/20" />
          <span className="flex-1 border-r border-dashed border-black/20 bg-[var(--wall)]" />
          <span className="flex-1 bg-[var(--wall)]" />
        </div>
      </div>
      <div className="absolute top-[600px] left-[38%] h-[150px] w-[200px] rotate-[-3deg] bg-[var(--rani-soft)] opacity-50" style={{ clipPath: "polygon(0 0,100% 0,100% 70%,82% 100%,55% 82%,30% 100%,0 86%)" }} />
    </div>
  );
}
