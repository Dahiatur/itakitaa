import type { Faq } from "@/config/faqs";

/** Questions as native disclosure rows: works without JavaScript. */
export function FaqList({ faqs, className }: { faqs: Faq[]; className?: string }) {
  return (
    <div className={`divide-y divide-rule border-y border-rule ${className ?? ""}`}>
      {faqs.map((faq) => (
        <details key={faq.question} className="group">
          <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 py-3 font-semibold">
            <span>{faq.question}</span>
            <span
              aria-hidden="true"
              className="text-title text-muted transition-transform group-open:rotate-45"
            >
              +
            </span>
          </summary>
          <p className="pb-4 text-muted">{faq.answer}</p>
        </details>
      ))}
    </div>
  );
}
