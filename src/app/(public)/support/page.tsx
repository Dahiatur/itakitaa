import type { Metadata } from "next";
import {
  ChatCircleText,
  EnvelopeSimple,
  Question,
  ShieldCheck,
} from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";
import type { ReactNode } from "react";
import { policyHref } from "@/config/policies";
import { getSupportEmail, getSupportWhatsapp } from "@/lib/env";

export const metadata: Metadata = {
  title: "Support",
  description: "Get help with a booking, a payment, a refund or your account.",
};

export default function SupportPage() {
  const email = getSupportEmail();
  const whatsapp = getSupportWhatsapp();

  return (
    <div>
      <section className="ruled border-b border-rule">
        <div className="container-page pb-10 pt-8 sm:pb-14 sm:pt-14">
          <p className="font-semibold text-ballpoint">Support</p>
          <h1 className="mt-2 text-display font-bold">How can we help?</h1>
          <p className="mt-3 max-w-xl text-muted">
            For a question about a booking or payment, please include your
            booking code so we can help you faster.
          </p>
        </div>
      </section>

      <div className="container-page grid gap-8 py-12 md:grid-cols-[1.2fr_1fr]">
        <section aria-labelledby="contact-heading">
          <h2 id="contact-heading" className="text-[1.75rem] font-bold">
            Contact us
          </h2>
          <div className="mt-4 grid gap-3">
            {email ? (
              <ContactCard
                icon={<EnvelopeSimple aria-hidden className="size-6" />}
                title="Email"
                href={`mailto:${email}`}
                detail={email}
              />
            ) : null}
            {whatsapp ? (
              <ContactCard
                icon={<ChatCircleText aria-hidden className="size-6" />}
                title="WhatsApp"
                href={`https://wa.me/${whatsapp.replace(/\D/g, "")}`}
                detail={whatsapp}
                external
              />
            ) : null}
            {!email && !whatsapp ? (
              <p className="rounded-card border border-rule bg-panel p-4 text-muted">
                Support contact details will be published here shortly.
              </p>
            ) : null}
          </div>
          <p className="mt-4 text-small text-muted">
            Already booked? Open the booking from{" "}
            <Link href="/dashboard" className="font-semibold text-ballpoint">
              My sessions
            </Link>{" "}
            to message your tutor or report a problem directly.
          </p>
        </section>

        <section aria-labelledby="topics-heading">
          <h2 id="topics-heading" className="text-[1.75rem] font-bold">
            Common topics
          </h2>
          <ul className="mt-4 divide-y divide-rule border-y border-rule">
            <Topic href="/faq" icon={<Question aria-hidden className="size-5" />}>
              Frequently asked questions
            </Topic>
            <Topic href={policyHref("refund")} icon={<ShieldCheck aria-hidden className="size-5" />}>
              Refunds and cancellations
            </Topic>
            <Topic
              href={policyHref("academic-integrity")}
              icon={<ShieldCheck aria-hidden className="size-5" />}
            >
              Academic integrity
            </Topic>
            <Topic href="/for-parents" icon={<Question aria-hidden className="size-5" />}>
              Information for parents
            </Topic>
          </ul>
        </section>
      </div>
    </div>
  );
}

function ContactCard({
  icon,
  title,
  href,
  detail,
  external,
}: {
  icon: ReactNode;
  title: string;
  href: string;
  detail: string;
  external?: boolean;
}) {
  return (
    <a
      href={href}
      {...(external ? { target: "_blank", rel: "noreferrer" } : {})}
      className="lift flex items-center gap-4 rounded-card border border-rule bg-paper p-4 hover:border-ballpoint/50"
    >
      <span className="flex size-12 items-center justify-center rounded-full bg-ballpoint-soft text-ballpoint">
        {icon}
      </span>
      <span>
        <span className="block font-semibold">{title}</span>
        <span className="block text-small text-muted">{detail}</span>
      </span>
    </a>
  );
}

function Topic({ href, icon, children }: { href: string; icon: ReactNode; children: ReactNode }) {
  return (
    <li>
      <Link href={href} className="flex min-h-14 items-center gap-3 font-semibold hover:text-ballpoint">
        <span className="text-ballpoint">{icon}</span>
        {children}
      </Link>
    </li>
  );
}
