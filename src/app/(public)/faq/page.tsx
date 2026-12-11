import type { Metadata } from "next";
import { FaqList } from "@/components/home/FaqList";
import { ButtonLink } from "@/components/kit";
import { CLASS_FAQS, studentFaqs, tutorFaqs } from "@/config/faqs";
import { getCommissionRates } from "@/server/settings-cache";

export const metadata: Metadata = {
  title: "Frequently asked questions",
  description:
    "Answers about booking, payment, refunds, group classes and tutoring on itakitaa.",
};

export default async function FaqPage() {
  const rates = await getCommissionRates();
  const SECTIONS = [
    { id: "students", title: "Booking and payment", faqs: studentFaqs(rates) },
    { id: "classes", title: "Group classes", faqs: CLASS_FAQS },
    { id: "tutors", title: "For tutors", faqs: tutorFaqs(rates) },
  ];

  return (
    <div>
      <section className="ruled border-b border-rule">
        <div className="container-page pb-10 pt-8 sm:pb-14 sm:pt-14">
          <p className="font-semibold text-ballpoint">Help</p>
          <h1 className="mt-2 text-display font-bold">Frequently asked questions</h1>
          <p className="mt-3 max-w-xl text-muted">
            Can&apos;t find what you&apos;re looking for? Our support team is
            happy to help.
          </p>
          <nav aria-label="FAQ sections" className="mt-5 flex flex-wrap gap-2">
            {SECTIONS.map((section) => (
              <a
                key={section.id}
                href={`#${section.id}`}
                className="inline-flex min-h-10 items-center rounded-full border border-ink/15 bg-paper px-4 text-small font-semibold shadow-[0_4px_10px_-4px_rgb(20_26_51/0.18)] hover:border-ballpoint/50"
              >
                {section.title}
              </a>
            ))}
          </nav>
        </div>
      </section>

      <div className="container-page max-w-3xl space-y-12 py-12">
        {SECTIONS.map((section) => (
          <section key={section.id} id={section.id} aria-labelledby={`${section.id}-heading`} className="scroll-mt-24">
            <h2 id={`${section.id}-heading`} className="text-[1.75rem] font-bold">
              {section.title}
            </h2>
            <FaqList faqs={section.faqs} className="mt-4" />
          </section>
        ))}

        <div className="rounded-card border border-rule bg-panel p-5">
          <h2 className="text-title font-bold">Still have a question?</h2>
          <p className="mt-1 text-muted">
            Contact our support team and we&apos;ll get back to you.
          </p>
          <ButtonLink href="/support" className="mt-4">
            Contact support
          </ButtonLink>
        </div>
      </div>
    </div>
  );
}
