import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import {
  Badge,
  Button,
  ButtonLink,
  Chip,
  CourseSearch,
  EmptyState,
  Field,
  Highlight,
  PayPanel,
  Price,
  SeatMeter,
  Stamp,
  TutorCardSkeleton,
  TutorSummaryCard,
} from "@/components/kit";
import { InteractiveDemos } from "./InteractiveDemos";

export const metadata: Metadata = {
  title: "Component kit (dev only)",
  robots: { index: false, follow: false },
};

/*
  Dev-only gallery of the component kit (D050 Phase 1). Every name, course,
  price and number on this page is sample content for reviewing the parts.
  It returns 404 in production.
*/
export default function ComponentGalleryPage() {
  if (process.env.NODE_ENV === "production") notFound();

  return (
    <div className="container-page py-8 sm:py-12">
      <p className="text-small text-muted">
        Dev only · sample content · not shown in production
      </p>
      <h1 className="mt-2 text-display font-bold">
        Component kit, <Highlight swipe>one page</Highlight>
      </h1>
      <p className="mt-3 max-w-2xl text-muted">
        Every part the new screens are built from. Rules live in DESIGN.md;
        tokens in src/styles/tokens.css.
      </p>

      <Section title="Colour">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ["paper", "bg-paper", "#FFFFFF"],
            ["ink", "bg-ink", "#141A33"],
            ["ballpoint", "bg-ballpoint", "#2337C6"],
            ["highlighter", "bg-highlighter", "#DDF54A"],
            ["margin", "bg-margin", "#D93A30"],
            ["rule", "bg-rule", "#DDE3F6"],
            ["panel", "bg-panel", "#F5F7FE"],
            ["muted", "bg-muted", "#545A74"],
          ].map(([name, cls, hex]) => (
            <div
              key={name}
              className="overflow-hidden rounded-card border border-rule"
            >
              <div className={`h-14 ${cls}`} />
              <p className="px-3 py-2 text-small">
                <b>{name}</b> <span className="text-muted">{hex}</span>
              </p>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Type">
        <p className="font-display text-display font-bold">
          Learn it from a senior
        </p>
        <p lang="bn" className="font-display text-[2rem] font-semibold">
          সিনিয়রের কাছে শেখো
        </p>
        <p className="text-title font-semibold">Title 21px · display face</p>
        <p>
          Body 16px. Every tutor is a student who passed the course you are
          stuck on.
        </p>
        <p lang="bn">
          প্রত্যেক টিউটর একজন শিক্ষার্থী, যে তোমার কোর্সটা পাস করেছে।
        </p>
        <p className="text-small text-muted">
          Small 13px · captions, hints, meta
        </p>
      </Section>

      <Section title="Buttons">
        <Row>
          <Button>Book Fri 4 pm</Button>
          <Button variant="secondary">See all times</Button>
          <Button variant="ghost">Share</Button>
          <Button variant="danger">Report</Button>
          <Button disabled>Disabled</Button>
          <ButtonLink href="/search" size="lg">
            Find a tutor
          </ButtonLink>
        </Row>
      </Section>

      <Section title="Badges, chips, stamps, prices">
        <Row>
          <Badge>Draft</Badge>
          <Badge tone="brand">New tutor</Badge>
          <Badge tone="highlight">2 seats left</Badge>
          <Badge tone="warning">Pay in 13 min</Badge>
        </Row>
        <Row>
          <Chip>EEE 101</Chip>
          <Chip selected>Signals</Chip>
          <Chip>Circuits II</Chip>
        </Row>
        <Row>
          <Stamp>ID checked</Stamp>
          <Stamp animate>Got A+ in EEE 101</Stamp>
        </Row>
        <Row>
          <Price amount={350} per="hour" className="text-title" />
          <Price amount={600} per="seat" />
          <Price amount={350} locale="bn" />
        </Row>
      </Section>

      <Section title="Course search">
        <CourseSearch
          className="max-w-lg"
          courses={["EEE 101", "Signals", "Circuits II", "Math 2"]}
          activeCourse="EEE 101"
        />
      </Section>

      <Section title="Tutor card and skeleton">
        <div className="grid max-w-lg gap-2">
          <TutorSummaryCard
            tutor={{
              href: "#",
              name: "Sample Tutor A",
              studyLine: "EEE, SUST · 4th year",
              hourlyRate: 350,
              proof: "Got A+ in EEE 101",
              nextSlot: "Fri 4 pm",
              ratingAvg: 4.8,
              ratingCount: 12,
            }}
          />
          <TutorSummaryCard
            tutor={{
              href: "#",
              name: "Sample Tutor B (new)",
              studyLine: "CSE, SUST · 3rd year",
              hourlyRate: 250,
              proof: "ID checked",
              ratingCount: 0,
            }}
          />
          <TutorCardSkeleton />
        </div>
      </Section>

      <Section title="Seat meter">
        <div className="grid max-w-lg gap-4">
          <SeatMeter capacity={6} taken={4} />
          <div className="rounded-card bg-ink p-3 text-white">
            <p className="font-semibold">Term-final group · EEE 101 (sample)</p>
            <SeatMeter capacity={10} taken={7} tone="dark" className="mt-2" />
          </div>
          <SeatMeter capacity={3} taken={3} />
        </div>
      </Section>

      <Section title="Form field">
        <div className="grid max-w-lg gap-4">
          <Field
            id="demo-trx"
            label="bKash TrxID"
            placeholder="e.g. 9C7A1B2D3E"
            hint="10 letters and numbers, from the bKash SMS."
          />
          <Field
            id="demo-err"
            label="Phone"
            defaultValue="01"
            error="That number looks too short. Check it and try again."
          />
        </div>
      </Section>

      <Section title="bKash pay panel">
        <div className="max-w-lg">
          <PayPanel
            amount={350}
            bkashNumber="01X-XXXX-XXXX"
            countdown={<Badge tone="warning">13:42 held</Badge>}
            refundNote="Your money is held until the session happens. Cancel 24h+ before: 100% back. Tutor no-show: full refund."
          >
            <Field
              id="demo-pay-trx"
              label="Transaction ID"
              placeholder="e.g. 9C7A1B2D3E"
            />
            <Button block className="mt-3">
              Submit payment
            </Button>
          </PayPanel>
        </div>
      </Section>

      <Section title="Slot picker, sheet and toast">
        <InteractiveDemos />
      </Section>

      <Section title="Empty state">
        <EmptyState
          title="No tutors for this course yet"
          action={
            <ButtonLink href="/search" variant="secondary">
              Browse all tutors
            </ButtonLink>
          }
        >
          We only list seniors we have checked. Try a nearby course code, or
          check back after the next batch is verified.
        </EmptyState>
      </Section>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-10 border-t border-rule pt-6">
      <h2 className="text-title font-bold">{title}</h2>
      <div className="mt-4 space-y-4">{children}</div>
    </section>
  );
}

function Row({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-center gap-3">{children}</div>;
}
