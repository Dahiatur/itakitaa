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
  "A real photo of you (no logos or group photos)",
  "A short bio and at least one course you can teach",
  "A demo video of you explaining one idea, a minute or two is enough",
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
            Juniors are stuck on the same chapters you were. Teach them 1-on-1
            on Google Meet, on your own schedule, and keep{" "}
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
            Move the sliders. This uses the real {COMMISSION_PERCENT}% fee,
            rounded the same way your payouts are. It isn&apos;t a promise of
            bookings: that depends on your courses, your profile and exam
            season.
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
                Students book a time from your weekly hours and pay itakitaa by
                bKash. A person confirms every payment before the session is
                locked in.
              </Point>
              <Point icon={<CheckCircle aria-hidden className="size-5" />}>
                After the session, you and the student both confirm it. If
                nobody raises a problem, it settles automatically{" "}
                {AUTO_RELEASE_HOURS} hours after it ends.
              </Point>
              <Point icon={<Wallet aria-hidden className="size-5" />}>
                Your payout (the session fee minus {COMMISSION_PERCENT}%) joins
                the payout queue and is sent to your bKash. If a student cancels
                late or doesn&apos;t show, the refund policy decides your share,
                and it&apos;s written down before anyone books.
              </Point>
            </ul>
          </div>
          <div>
            <h2 className="text-[1.75rem] font-bold">What we check</h2>
            <p className="mt-2 text-muted">
              A person reviews every profile before it goes live. You need:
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
            Explain, practise and review the student&apos;s own attempt. Never
            sit an exam or write work they submit.{" "}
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
            Asking a student to pay you directly gets flagged in chat and can
            end your account. It also removes the refund protection that makes
            students trust you.
          </Rule>
          <Rule
            icon={<ChatCircleText aria-hidden className="size-6" />}
            title="Show up, or cancel early"
          >
            If you can&apos;t make it, cancel from the booking page. A no-show
            means a full refund for the student and no payout for that session.
          </Rule>
        </div>
      </section>

      <section className="bg-ink text-white">
        <div className="container-page flex flex-col items-start gap-5 py-12 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-[1.75rem] font-bold">Ready when you are</h2>
            <p className="mt-1 text-white/75">
              Apply with your university email. Your profile goes live after a
              person checks it.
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
