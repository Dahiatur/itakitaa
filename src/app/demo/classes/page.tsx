import { sampleOpenCohorts } from "@/server/demo/sample-content";
import { DemoFooter, DemoHeader } from "@/components/demo/Chrome";
import { ClassFlyer } from "@/components/demo/ClassFlyer";

export const metadata = { title: "Group classes · Demo redesign" };

export default function DemoClasses() {
  const classes = sampleOpenCohorts();
  return (
    <>
      <DemoHeader current="/demo/classes" />
      <section className="mx-auto max-w-[1240px] px-5 pt-8 md:px-8 md:pt-12">
        <h1 className="fw-display max-w-[14ch] text-[3rem] md:text-[5.4rem]">Group classes before your exam</h1>
        <div className="mt-8 grid gap-6 border-y-2 border-[var(--ink)] py-6 md:grid-cols-3 md:gap-10">
          <Rule title="Early seats cost less">
            The first three seats cost the tutor&apos;s base price. Each later seat costs a little more,
            and your price is fixed the moment you join.
          </Rule>
          <Rule title="Runs with three students">
            A class goes ahead when three seats are paid 24 hours before it starts.
          </Rule>
          <Rule title="Full refund if it doesn't run">
            If a class doesn&apos;t fill, or the tutor doesn&apos;t attend, you receive a full refund.
          </Rule>
        </div>
      </section>
      <section aria-label="Open classes" className="mx-auto mt-12 grid max-w-[1240px] gap-10 px-5 md:grid-cols-2 md:gap-x-10 md:gap-y-14 md:px-8">
        {classes.map((c, i) => (
          <ClassFlyer key={c.id} cohort={c} index={i} animate />
        ))}
      </section>
      <DemoFooter />
    </>
  );
}

function Rule({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h2 className="fw-display text-[1.7rem]">{title}</h2>
      <p className="mt-1.5 text-[15px] leading-relaxed text-[var(--ink-soft)]">{children}</p>
    </div>
  );
}
