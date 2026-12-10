import type { Metadata } from "next";
import {
  CalendarCheck,
  ChatCircleText,
  CheckCircle,
  ShieldCheck,
  Wallet,
} from "@phosphor-icons/react/dist/ssr";
import type { ReactNode } from "react";
import { EarningsCalculator } from "@/components/home/EarningsCalculator";
import { ButtonLink, Highlight } from "@/components/kit";
import { AUTO_RELEASE_HOURS } from "@/config/completion";
import { COMMISSION_PERCENT } from "@/config/payments";
import { policyHref } from "@/config/policies";
import { getAppUrl } from "@/lib/env";
import { MAX_HOURLY_RATE, MIN_HOURLY_RATE } from "@/lib/validation/tutor";

const appUrl = getAppUrl();

export const metadata: Metadata = {
  title: "Tutor on itakitaa",
  description: `Passed a hard course? Teach it 1-on-1 on Google Meet, set your own hours and rate, and keep ${100 - COMMISSION_PERCENT}% of every session.`,
  alternates: { canonical: `${appUrl}/for-tutors` },
};

const requirements = [
  "A university email from a Bangladeshi university we support",
  "A clear photo of you (no logos or group photos)",
  "A short bio and at least one course you can teach",
  "A short video of you explaining one idea (a minute or two is plenty)",
  "A Google Meet link you'll use for sessions",
  `An hourly rate between ৳${MIN_HOURLY_RATE} and ৳${MAX_HOURLY_RATE}`,
];

export default function ForTutorsPage() {
  return (
    <div>
      <section className="ruled border-b border-rule">
        <div className="container-page pb-10 pt-8 sm:pb-14 sm:pt-14">
          <p className="font-semibold text-ballpoint">
            For university students
          </p>
          <h1 className="mt-2 max-w-[18ch] text-display font-bold text-balance sm:text-[3.25rem]">
            Get paid to explain the course you{" "}
            <Highlight swipe>already passed.</Highlight>
          </h1>
          <p className="mt-4 max-w-xl text-[1.0625rem] text-muted">
            Your juniors are stuck on the same chapters you were. Help them out
            on Google Meet, whenever you&apos;re free, and keep{" "}
            {100 - COMMISSION_PERCENT}% of every session.
          </p>
          <ButtonLink href="/register?role=tutor" size="lg" className="mt-6">
            Apply in 5 minutes
          </ButtonLink>
        </div>
      </section>

      <section className="container-page grid gap-8 py-12 md:grid-cols-2 md:items-start">
        <div>
          <h2 className="text-[1.75rem] font-bold">What could you earn?</h2>
          <p className="mt-2 text-muted">
            Play with the numbers. The math uses our real {COMMISSION_PERCENT}%
            fee, so it matches what you&apos;d actually get. How many bookings
            you get depends on your courses, your profile and how close exams
            are.
          </p>
        </div>
        <EarningsCalculator
          minRate={MIN_HOURLY_RATE}
          maxRate={MAX_HOURLY_RATE}
        />
      </section>

      <section className="border-y border-rule bg-panel">
        <div className="container-page grid gap-8 py-12 md:grid-cols-2">
          <div>
            <h2 className="text-[1.75rem] font-bold">How you get paid</h2>
            <ul className="mt-5 space-y-4">
              <Point icon={<CalendarCheck aria-hidden className="size-5" />}>
                Students pick a time from your weekly hours and pay us by bKash.
                We check every payment before the session is locked in.
              </Point>
              <Point icon={<CheckCircle aria-hidden className="size-5" />}>
                After the session, you both confirm it happened. If nobody
                reports a problem, it settles on its own{" "}
                {AUTO_RELEASE_HOURS} hours after it ends.
              </Point>
              <Point icon={<Wallet aria-hidden className="size-5" />}>
                Then we send your share (the fee minus {COMMISSION_PERCENT}%) to
                your bKash. If a student cancels late or doesn&apos;t show up,
                you still get paid part or all of it, as the refund policy
                says.
              </Point>
            </ul>
          </div>
          <div>
            <h2 className="text-[1.75rem] font-bold">What we check</h2>
            <p className="mt-2 text-muted">
              We look at every profile before it goes live. You&apos;ll need:
            </p>
            <ul className="mt-4 space-y-2.5">
              {requirements.map((item) => (
                <li key={item} className="flex gap-2.5">
                  <CheckCircle
                    aria-hidden
                    weight="fill"
                    className="mt-0.5 size-5 shrink-0 text-ballpoint"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="container-page py-12">
        <h2 className="text-[1.75rem] font-bold">
          The rules that keep it fair
        </h2>
        <div className="mt-5 grid gap-5 md:grid-cols-3">
          <Rule
            icon={<ShieldCheck aria-hidden className="size-6" />}
            title="Teach, don't do the work"
          >
            Explain, practise and check their attempts. Never sit an exam or
            write anything they&apos;ll hand in.{" "}
            <a
              href={policyHref("academic-integrity")}
              className="font-semibold text-ballpoint"
            >
              Academic integrity policy
            </a>
          </Rule>
          <Rule
            icon={<Wallet aria-hidden className="size-6" />}
            title="All payments through itakitaa"
          >
            Asking a student to pay you directly gets flagged in the chat and can
            get your account closed. It also takes away the refund promise that
            makes students trust you in the first place.
          </Rule>
          <Rule
            icon={<ChatCircleText aria-hidden className="size-6" />}
            title="Show up, or cancel early"
          >
            Can&apos;t make it? Let us know early. If you just don&apos;t show
            up, the student gets a full refund and you don&apos;t get paid.
          </Rule>
        </div>
      </section>

      <section className="bg-ink text-white">
        <div className="container-page flex flex-col items-start gap-5 py-12 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-[1.75rem] font-bold">Ready when you are</h2>
            <p className="mt-1 text-white/75">
              Sign up with your uni email. We&apos;ll check your profile and put
              it live.
            </p>
          </div>
          <ButtonLink href="/register?role=tutor" size="lg" variant="marker">
            Apply as a tutor
          </ButtonLink>
        </div>
      </section>
    </div>
  );
}

function Point({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="mt-0.5 shrink-0 text-ballpoint">{icon}</span>
      <span>{children}</span>
    </li>
  );
}

function Rule({
  icon,
  title,
  children,
}: {
  icon: ReactNode;
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="rounded-card border border-rule p-4">
      <span className="text-ballpoint">{icon}</span>
      <h3 className="mt-2 text-title font-bold">{title}</h3>
      <p className="mt-1 text-muted">{children}</p>
    </div>
  );
}
