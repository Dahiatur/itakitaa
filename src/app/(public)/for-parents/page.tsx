import type { Metadata } from "next";
import {
  ChatCircleText,
  IdentificationCard,
  ShieldCheck,
  Wallet,
} from "@phosphor-icons/react/dist/ssr";
import type { ReactNode } from "react";
import { RefundLadder } from "@/components/home/RefundLadder";
import { ButtonLink, Illustration } from "@/components/kit";
import { TUTOR_NO_SHOW_GOODWILL_BDT } from "@/config/payments";
import { policyHref } from "@/config/policies";
import { getAppUrl } from "@/lib/env";
import { formatTaka } from "@/lib/format";

const appUrl = getAppUrl();

export const metadata: Metadata = {
  title: "For parents",
  description:
    "How itakitaa verifies its tutors, how sessions work, and how your payment is protected until each session takes place.",
  alternates: { canonical: `${appUrl}/for-parents` },
};

/*
  English by default (D052). This is the page a student forwards to the person
  who pays. A Bangla version returns with the language setting.
*/
export default function ForParentsPage() {
  return (
    <div>
      <section className="ruled border-b border-rule">
        <div className="container-page pb-10 pt-8 sm:pb-14 sm:pt-14">
          <p className="font-semibold text-ballpoint">For parents</p>
          <h1 className="mt-2 max-w-[20ch] text-display font-bold text-balance">
            Your child learns from a verified university senior
          </h1>
          <p className="mt-4 max-w-xl text-[1.0625rem] text-muted">
            Tutors on itakitaa are students at Bangladeshi universities who have
            already completed the course they teach. Sessions take place
            one-on-one on Google Meet. Payment is made by bKash to itakitaa and
            is held until the session has taken place.
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            <ButtonLink href="/search">Browse tutors</ButtonLink>
            <ButtonLink href={policyHref("refund")} variant="secondary">
              Refund policy
            </ButtonLink>
          </div>
        </div>
      </section>

      <section className="container-page py-12">
        <div className="flex items-center gap-4">
          <Illustration name="verified-badge" className="w-16 shrink-0 sm:w-20" />
          <h2 className="text-[1.75rem] font-bold">How we verify tutors</h2>
        </div>
        <div className="mt-5 grid gap-5 md:grid-cols-3">
          <Card
            icon={<IdentificationCard aria-hidden className="size-6" />}
            title="University email"
          >
            Every tutor registers with their own university email address.
          </Card>
          <Card
            icon={<ShieldCheck aria-hidden className="size-6" />}
            title="Reviewed by our team"
          >
            A member of our team reviews each tutor&apos;s photo, bio and demo
            video before approval. Profiles are not visible to anyone until
            then.
          </Card>
          <Card
            icon={<ChatCircleText aria-hidden className="size-6" />}
            title="Safe messaging"
          >
            All communication happens in the in-app chat. Any conversation can
            be reported in one tap and is reviewed by our team. Students can
            also choose to see only female or only male tutors.
          </Card>
        </div>
      </section>

      <section className="border-y border-rule bg-panel">
        <div className="container-page grid gap-8 py-12 md:grid-cols-2 md:items-start">
          <div>
            <h2 className="text-[1.75rem] font-bold">
              How your payment is protected
            </h2>
            <ul className="mt-5 space-y-4">
              <li className="flex gap-3">
                <Wallet
                  aria-hidden
                  className="mt-1 size-5 shrink-0 text-ballpoint"
                />
                <span>
                  Payment is sent to itakitaa&apos;s bKash account, never
                  directly to the tutor. Tutors are paid only after the session
                  is completed.
                </span>
              </li>
              <li className="flex gap-3">
                <ShieldCheck
                  aria-hidden
                  className="mt-1 size-5 shrink-0 text-ballpoint"
                />
                <span>
                  If a tutor does not attend, the student receives a full
                  refund plus an additional{" "}
                  {formatTaka(TUTOR_NO_SHOW_GOODWILL_BDT)} from us.
                </span>
              </li>
              <li className="flex gap-3">
                <ChatCircleText
                  aria-hidden
                  className="mt-1 size-5 shrink-0 text-margin"
                />
                <span>
                  If anyone contacts you privately and asks for money in
                  itakitaa&apos;s name, please do not pay. We never request
                  payment that way.
                </span>
              </li>
            </ul>
          </div>
          <div className="rounded-card border border-rule bg-paper p-4 sm:p-5">
            <h3 className="font-semibold">Refunds if the student cancels</h3>
            <p className="mb-3 text-small text-muted">
              The earlier a session is cancelled, the more is refunded.
            </p>
            <RefundLadder />
          </div>
        </div>
      </section>

      <section className="container-page py-12">
        <h2 className="text-[1.75rem] font-bold">Academic integrity</h2>
        <p className="mt-3 max-w-2xl text-muted">
          Tutors explain concepts, practise problems with the student and
          review the student&apos;s own work. Sitting an exam or completing
          work that will be submitted on someone&apos;s behalf is not allowed
          on itakitaa.{" "}
          <a
            href={policyHref("academic-integrity")}
            className="font-semibold text-ballpoint"
          >
            Read the academic integrity policy
          </a>
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <ButtonLink href="/search">Find a tutor</ButtonLink>
          <ButtonLink href={policyHref("refund")} variant="secondary">
            Refund policy
          </ButtonLink>
        </div>
      </section>
    </div>
  );
}

function Card({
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
      <h3 className="mt-2 text-title font-bold leading-[1.3]">{title}</h3>
      <p className="mt-1 text-muted">{children}</p>
    </div>
  );
}
