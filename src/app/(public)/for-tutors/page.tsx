import type { Metadata } from "next";
import {
  CalendarCheck,
  ChatCircleText,
  CheckCircle,
  ShieldCheck,
  Wallet,
} from "@phosphor-icons/react/dist/ssr";
import type { ReactNode } from "react";
import { ButtonLink, Highlight, Illustration } from "@/components/kit";
import { AUTO_RELEASE_HOURS } from "@/config/completion";
import { policyHref } from "@/config/policies";
import { getAppUrl } from "@/lib/env";

const appUrl = getAppUrl();

export const metadata: Metadata = {
  title: "Tutor on itakitaa",
  description:
    "Teach a course you have completed, one-on-one on Google Meet. Set your own hours and rate, and get paid to your bKash every week.",
  alternates: { canonical: `${appUrl}/for-tutors` },
};

const requirements = [
  "A university email from a Bangladeshi university we support",
  "A clear photo of yourself (no logos or group photos)",
  "A short bio and at least one course you can teach",
  "A short demo video explaining one concept (one to two minutes)",
  "A Google Meet link you'll use for sessions",
  "The hourly rate you'd like to charge",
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
            Earn by teaching the courses you&apos;ve{" "}
            <Highlight swipe>already completed.</Highlight>
          </h1>
          <p className="mt-4 max-w-xl text-[1.0625rem] text-muted">
            Juniors are stuck on the chapters you&apos;ve already mastered.
            Teach them on Google Meet, when you&apos;re free, at your own rate.
          </p>
          <ButtonLink href="/register?role=tutor" size="lg" className="mt-6">
            Apply to tutor
          </ButtonLink>
        </div>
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
                A session completes as soon as you and the student both confirm
                it. It also completes {AUTO_RELEASE_HOURS} hours after it ends
                if the student confirmed it, or if you joined from the booking
                page and nobody reports a problem. Otherwise our team checks
                first.
              </Point>
              <Point icon={<Wallet aria-hidden className="size-5" />}>
                On Sundays we send your earnings (the session fee minus our
                platform fee) for sessions marked complete by Saturday night.
                Add and confirm your bKash number first. If a student cancels late or
                doesn&apos;t attend, you are compensated as set out in the
                refund policy.
              </Point>
            </ul>
          </div>
          <div>
            <Illustration name="verified-badge" className="mb-3 w-24" />
            <h2 className="text-[1.75rem] font-bold">What you need to apply</h2>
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
            possible. If you don&apos;t join, the student gets a refund or a new time,
            you aren&apos;t paid, and it is recorded.
          </Rule>
        </div>
      </section>

      <section className="bg-ink text-white">
        <div className="container-page flex flex-col items-start gap-5 py-12 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-[1.75rem] font-bold">Apply with your university email</h2>
            <p className="mt-1 text-white/75">
              Your profile goes live once our team has reviewed it.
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
