import type { Metadata } from "next";
import {
  GraduationCap,
  ShieldCheck,
  Wallet,
} from "@phosphor-icons/react/dist/ssr";
import type { ReactNode } from "react";
import { ButtonLink, Highlight } from "@/components/kit";
import { getCommissionRates } from "@/server/settings-cache";

export const metadata: Metadata = {
  title: "About itakitaa",
  description:
    "itakitaa connects university students with verified seniors who have already completed the course they need help with.",
};

export default async function AboutPage() {
  const { oneOnOnePercent } = await getCommissionRates();
  return (
    <div>
      <section className="ruled border-b border-rule">
        <div className="container-page pb-10 pt-8 sm:pb-14 sm:pt-14">
          <p className="font-semibold text-ballpoint">About us</p>
          <h1 className="mt-2 max-w-[20ch] text-display font-bold text-balance">
            Help from someone who has{" "}
            <Highlight>already been there.</Highlight>
          </h1>
          <p className="mt-4 max-w-2xl text-[1.0625rem] text-muted">
            itakitaa is a peer tutoring platform for university students in
            Bangladesh. We connect students with verified seniors who have
            already completed the course they need help with, for one-on-one
            sessions and small group classes on Google Meet.
          </p>
        </div>
      </section>

      <section className="container-page py-12" aria-labelledby="believe-heading">
        <h2 id="believe-heading" className="text-[1.75rem] font-bold">
          What we stand for
        </h2>
        <div className="mt-5 grid gap-5 md:grid-cols-3">
          <Value icon={<GraduationCap aria-hidden className="size-6" />} title="Learning from peers">
            A senior who recently completed a course knows where students get
            stuck and how the exams are set. That experience is what we help
            students reach.
          </Value>
          <Value icon={<ShieldCheck aria-hidden className="size-6" />} title="Trust and safety">
            Every tutor is verified with a university email and reviewed by our
            team. Chats stay on the platform, and any concern can be reported
            in one tap.
          </Value>
          <Value icon={<Wallet aria-hidden className="size-6" />} title="Fair payments">
            Students pay by bKash and the payment is held until the session
            takes place. Tutors keep {100 - oneOnOnePercent}% of every
            one-on-one session.
          </Value>
        </div>
      </section>

      <section className="border-t border-rule bg-panel">
        <div className="container-page flex flex-col gap-4 py-12 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-[1.75rem] font-bold">Ready to get started?</h2>
            <p className="mt-1 text-muted">
              Find a tutor for your course, or apply to teach one you know well.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <ButtonLink href="/search">Browse tutors</ButtonLink>
            <ButtonLink href="/for-tutors" variant="secondary">
              Become a tutor
            </ButtonLink>
          </div>
        </div>
      </section>
    </div>
  );
}

function Value({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <div className="rounded-card border border-rule p-4">
      <span className="text-ballpoint">{icon}</span>
      <h3 className="mt-2 text-title font-bold">{title}</h3>
      <p className="mt-1 text-muted">{children}</p>
    </div>
  );
}
