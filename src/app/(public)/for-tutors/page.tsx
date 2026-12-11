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
import { ButtonLink, Highlight, Illustration } from "@/components/kit";
import { AUTO_RELEASE_HOURS } from "@/config/completion";
import { getCommissionRates } from "@/server/settings-cache";
import { policyHref } from "@/config/policies";
import { getAppUrl } from "@/lib/env";
import { MAX_HOURLY_RATE, MIN_HOURLY_RATE } from "@/lib/validation/tutor";

const appUrl = getAppUrl();

export async function generateMetadata(): Promise<Metadata> {
  const rates = await getCommissionRates();
  return {
    title: "Tutor on itakitaa",
    description: `Teach a course you have completed, one-on-one on Google Meet. Set your own hours and rate, and keep ${100 - rates.oneOnOnePercent}% of every session.`,
    alternates: { canonical: `${appUrl}/for-tutors` },
  };
}

const requirements = [
  "A university email from a Bangladeshi university we support",
  "A clear photo of yourself (no logos or group photos)",
  "A short bio and at least one course you can teach",
  "A short demo video explaining one concept (one to two minutes)",
  "A Google Meet link you'll use for sessions",
  `An hourly rate between ৳${MIN_HOURLY_RATE} and ৳${MAX_HOURLY_RATE}`,
];

export default async function ForTutorsPage() {
  const rates = await getCommissionRates();
  const commission = rates.oneOnOnePercent;
  return (
    <div>
      <section className="ruled border-b border-rule">
        <div className="container-page pb-10 pt-8 sm:pb-14 sm:pt-14">
          <p className="font-semibold text-ballpoint">
            For university students
          </p>
          <h1 className="mt-2 max-w-[18ch] text-display font-bold text-balance sm:text-[3.25rem]">
            Earn by teaching the courses you&apos;ve{" "}
            <Highlight swipe>already completed.</Highlight>
          </h1>
          <p className="mt-4 max-w-xl text-[1.0625rem] text-muted">
            Juniors are struggling with the same chapters you once did. Teach
            them one-on-one on Google Meet, on your own schedule, and keep{" "}
            {100 - commission}% of every session.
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
            Adjust the sliders to estimate your earnings. The calculation uses our
            actual {commission}% fee. Bookings aren&apos;t guaranteed and
            depend on your courses, your profile and the exam season.
          </p>
        </div>
        <EarningsCalculator
          minRate={MIN_HOURLY_RATE}
          maxRate={MAX_HOURLY_RATE}
          commissionPercent={rates.oneOnOnePercent}
        />
      </section>

      <section className="border-y border-rule bg-panel">
        <div className="container-page grid gap-8 py-12 md:grid-cols-2">
          <div>
            <h2 className="text-[1.75rem] font-bold">How you get paid</h2>
            <ul className="mt-5 space-y-4">
              <Point icon={<CalendarCheck aria-hidden className="size-5" />}>
                Students book a time from your weekly availability and pay
                itakitaa by bKash. Our team verifies every payment before the
                session is confirmed.
              </Point>
              <Point icon={<CheckCircle aria-hidden className="size-5" />}>
                After the session, you and the student both confirm it. If no
                concern is raised, it is completed automatically{" "}
                {AUTO_RELEASE_HOURS} hours after it ends.
              </Point>
              <Point icon={<Wallet aria-hidden className="size-5" />}>
                Your payout (the session fee minus {commission}%) is
                then sent to your bKash account. If a student cancels late or
                doesn&apos;t attend, you are compensated as set out in the
                refund policy.
              </Point>
            </ul>
          </div>
          <div>
            <Illustration name="verified-badge" className="mb-3 w-24" />
            <h2 className="text-[1.75rem] font-bold">What we check</h2>
            <p className="mt-2 text-muted">
              Our team reviews every profile before it goes live. You&apos;ll need:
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
            title="Teach, don't do the work for them"
          >
            Explain concepts, practise together and review the student&apos;s own
            work. Never sit an exam or write work they will submit.{" "}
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
            Asking a student to pay you directly is flagged in chat and can lead to
            your account being closed. It also removes the refund protection that
            students rely on.
          </Rule>
          <Rule
            icon={<ChatCircleText aria-hidden className="size-6" />}
            title="Attend every session, or cancel early"
          >
            If you can&apos;t make a session, contact support as early as
            possible. A no-show means a full refund for the student and no payout
            for you.
          </Rule>
        </div>
      </section>

      <section className="bg-ink text-white">
        <div className="container-page flex flex-col items-start gap-5 py-12 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-[1.75rem] font-bold">Ready when you are</h2>
            <p className="mt-1 text-white/75">
              Apply with your university email. Your profile goes live once our
              team has reviewed it.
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
