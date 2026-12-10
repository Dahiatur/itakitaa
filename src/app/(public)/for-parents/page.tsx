import type { Metadata } from "next";
import {
  ChatCircleText,
  IdentificationCard,
  ShieldCheck,
  Wallet,
} from "@phosphor-icons/react/dist/ssr";
import type { ReactNode } from "react";
import { RefundLadder } from "@/components/home/RefundLadder";
import { ButtonLink } from "@/components/kit";
import { TUTOR_NO_SHOW_GOODWILL_BDT } from "@/config/payments";
import { policyHref } from "@/config/policies";
import { getAppUrl } from "@/lib/env";
import { formatTaka } from "@/lib/format";

const appUrl = getAppUrl();

export const metadata: Metadata = {
  title: "অভিভাবকদের জন্য · For parents",
  description:
    "itakitaa কীভাবে কাজ করে, টিউটরদের কীভাবে যাচাই করা হয়, আর আপনার টাকা কীভাবে নিরাপদ থাকে। How itakitaa checks tutors and keeps your money safe.",
  alternates: { canonical: `${appUrl}/for-parents` },
};

/*
  Bangla first: this is the page a student forwards to the person who pays.
  Parents are addressed as আপনি. An English summary follows for anyone who
  prefers it. (D050 Phase 4)
*/
export default function ForParentsPage() {
  return (
    <div>
      <section lang="bn" className="ruled border-b border-rule">
        <div className="container-page pb-10 pt-8 sm:pb-14 sm:pt-14">
          <p className="font-semibold text-ballpoint">অভিভাবকদের জন্য</p>
          <h1 className="mt-2 max-w-[20ch] text-display font-bold leading-[1.2] text-balance">
            আপনার সন্তান পড়া বুঝবে একজন যাচাই করা সিনিয়রের কাছে
          </h1>
          <p className="mt-4 max-w-xl text-[1.0625rem] text-muted">
            itakitaa-তে টিউটররা বাংলাদেশের বিশ্ববিদ্যালয়ের শিক্ষার্থী, যারা
            কোর্সটা আগে পাস করেছে। ক্লাস হয় Google Meet-এ, একজনের সাথে একজন।
            টাকা bKash-এ দেওয়া হয়, আর ক্লাস না হওয়া পর্যন্ত টাকা আমাদের কাছে
            জমা থাকে।
          </p>
          <a
            href="#english"
            lang="en"
            className="mt-4 inline-block font-semibold text-ballpoint"
          >
            Read in English ↓
          </a>
        </div>
      </section>

      <section lang="bn" className="container-page py-12">
        <h2 className="text-[1.75rem] font-bold leading-[1.3]">
          আমরা কী কী যাচাই করি
        </h2>
        <div className="mt-5 grid gap-5 md:grid-cols-3">
          <Card
            icon={<IdentificationCard aria-hidden className="size-6" />}
            title="বিশ্ববিদ্যালয়ের ইমেইল"
          >
            প্রত্যেক টিউটরকে নিজের বিশ্ববিদ্যালয়ের ইমেইল দিয়ে নিবন্ধন করতে
            হয়।
          </Card>
          <Card
            icon={<ShieldCheck aria-hidden className="size-6" />}
            title="মানুষের হাতে যাচাই"
          >
            ছবি, পরিচিতি আর একটা ডেমো ভিডিও আমাদের টিমের একজন দেখে অনুমোদন দেন।
            তার আগে প্রোফাইল কেউ দেখতে পায় না।
          </Card>
          <Card
            icon={<ChatCircleText aria-hidden className="size-6" />}
            title="নিরাপদ চ্যাট"
          >
            সব কথা হয় অ্যাপের চ্যাটে। অস্বস্তিকর কিছু হলে এক চাপে রিপোর্ট করা
            যায়, আর একজন মানুষ তা পড়ে দেখেন। চাইলে শুধু মহিলা টিউটর খোঁজা
            যায়।
          </Card>
        </div>
      </section>

      <section lang="bn" className="border-y border-rule bg-panel">
        <div className="container-page grid gap-8 py-12 md:grid-cols-2 md:items-start">
          <div>
            <h2 className="text-[1.75rem] font-bold leading-[1.3]">
              আপনার টাকা কীভাবে নিরাপদ থাকে
            </h2>
            <ul className="mt-5 space-y-4">
              <li className="flex gap-3">
                <Wallet
                  aria-hidden
                  className="mt-1 size-5 shrink-0 text-ballpoint"
                />
                <span>
                  টাকা পাঠানো হয় itakitaa-র bKash নম্বরে, টিউটরকে সরাসরি নয়।
                  ক্লাস শেষ হওয়ার পরেই টিউটর টাকা পান।
                </span>
              </li>
              <li className="flex gap-3">
                <ShieldCheck
                  aria-hidden
                  className="mt-1 size-5 shrink-0 text-ballpoint"
                />
                <span>
                  টিউটর ক্লাসে না এলে পুরো টাকা ফেরত, সাথে আমাদের পক্ষ থেকে আরও{" "}
                  {formatTaka(TUTOR_NO_SHOW_GOODWILL_BDT, "bn")}।
                </span>
              </li>
              <li className="flex gap-3">
                <ChatCircleText
                  aria-hidden
                  className="mt-1 size-5 shrink-0 text-margin"
                />
                <span>
                  কেউ যদি ব্যক্তিগতভাবে যোগাযোগ করে itakitaa-র নামে টাকা চায়,
                  দেবেন না। আমরা কখনো এভাবে টাকা চাই না।
                </span>
              </li>
            </ul>
          </div>
          <div className="rounded-card border border-rule bg-paper p-4 sm:p-5">
            <h3 className="font-semibold">ক্লাস বাতিল করলে কত টাকা ফেরত</h3>
            <p className="mb-3 text-small text-muted" lang="en">
              Refund if the student cancels
            </p>
            <RefundLadder />
          </div>
        </div>
      </section>

      <section lang="bn" className="container-page py-12">
        <h2 className="text-[1.75rem] font-bold leading-[1.3]">
          পড়াশোনার সততা
        </h2>
        <p className="mt-3 max-w-2xl">
          টিউটর অধ্যায় বুঝিয়ে দেন, প্র্যাকটিস করান, আর শিক্ষার্থীর নিজের করা
          উত্তর দেখে দেন। কারো হয়ে পরীক্ষা দেওয়া বা জমা দেওয়ার কাজ করে দেওয়া
          এখানে নিষেধ।
        </p>
        <div className="mt-5 flex flex-wrap gap-2" lang="en">
          <ButtonLink href="/search">Find a tutor</ButtonLink>
          <ButtonLink href={policyHref("refund")} variant="secondary">
            Refund policy
          </ButtonLink>
        </div>
      </section>

      <section id="english" className="border-t border-rule bg-panel">
        <div className="container-page py-12">
          <h2 className="text-[1.75rem] font-bold">In English</h2>
          <div className="mt-4 max-w-2xl space-y-3 text-muted">
            <p>
              Tutors on itakitaa are Bangladeshi university students who passed
              the course they teach. Sessions are 1-on-1 on Google Meet.
            </p>
            <p>
              Every tutor signs up with a university email, and we check their
              photo, bio and demo video ourselves before anyone can book them.
              All chat stays inside the app with a Report button, and students
              can choose to see female tutors only.
            </p>
            <p>
              Payment goes by bKash to itakitaa, never straight to the tutor,
              and we hold it until the session happens. If the tutor doesn&apos;t
              join, the student gets a full refund plus{" "}
              {formatTaka(TUTOR_NO_SHOW_GOODWILL_BDT)}. Cancellation refunds
              follow the written ladder above.
            </p>
            <p>
              Tutors explain and practise; they never sit exams or write work
              that gets submitted.{" "}
              <a
                href={policyHref("academic-integrity")}
                className="font-semibold text-ballpoint"
              >
                Academic integrity policy
              </a>
            </p>
          </div>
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
