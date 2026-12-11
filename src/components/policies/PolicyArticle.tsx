import Link from "next/link";
import {
  POLICIES,
  POLICY_LAST_UPDATED,
  policyHref,
  type PolicySummary,
} from "@/config/policies";
import { policyContent, type PolicyBlock } from "@/config/policy-content";
import { getCommissionRates } from "@/server/settings-cache";
import { getSupportEmail, getSupportWhatsapp } from "@/lib/env";

function headingId(heading: string): string {
  return heading
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function Block({ block }: { block: PolicyBlock }) {
  switch (block.kind) {
    case "paragraph":
      return <p className="text-sm leading-7 text-muted sm:text-base">{block.text}</p>;
    case "list":
      return (
        <ul className="space-y-2 pl-5 text-sm leading-7 text-muted sm:text-base">
          {block.items.map((item) => (
            <li key={item} className="list-disc">
              {item}
            </li>
          ))}
        </ul>
      );
    case "steps":
      return (
        <ol className="space-y-2 pl-5 text-sm leading-7 text-muted sm:text-base">
          {block.items.map((item) => (
            <li key={item} className="list-decimal">
              {item}
            </li>
          ))}
        </ol>
      );
    case "callout":
      return (
        <p className="rounded-xl border border-brand/20 bg-brand-soft/70 px-4 py-3 text-sm leading-7 text-brand-dark sm:text-base">
          {block.text}
        </p>
      );
    case "table":
      return (
        <figure className="space-y-2">
          <div className="grid gap-2 sm:hidden">
            {block.rows.map((row) => (
              <div
                key={row.join("-")}
                className="rounded-xl border border-line bg-white p-3 text-sm leading-6"
              >
                <p className="font-semibold">{row[0]}</p>
                <p className="mt-1 text-muted">
                  {block.headers[1]}:{" "}
                  <span className="text-ink">{row[1]}</span>
                </p>
                <p className="text-muted">
                  {block.headers[2]}:{" "}
                  <span className="text-ink">{row[2]}</span>
                </p>
              </div>
            ))}
          </div>
          <div className="hidden overflow-x-auto sm:block">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-line">
                  {block.headers.map((header) => (
                    <th key={header} scope="col" className="py-2 pr-4 font-semibold">
                      {header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {block.rows.map((row) => (
                  <tr key={row.join("-")} className="border-b border-line/60">
                    {row.map((cell, index) => (
                      <td
                        key={`${row[0]}-${index}`}
                        className={`py-2 pr-4 align-top ${
                          index === 0 ? "font-medium" : "text-muted"
                        }`}
                      >
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </figure>
      );
    default:
      return null;
  }
}

export async function PolicyArticle({ policy }: { policy: PolicySummary }) {
  const sections = policyContent(await getCommissionRates())[policy.slug];
  const supportEmail = getSupportEmail();
  const supportWhatsapp = getSupportWhatsapp();
  const related = POLICIES.filter((item) => item.slug !== policy.slug);

  return (
    <article className="min-w-0">
      <header>
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">
          Last updated {POLICY_LAST_UPDATED}
        </p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">
          {policy.title}
        </h1>
        <p className="mt-3 text-base leading-7 text-muted">{policy.summary}</p>
      </header>

      <div className="mt-8 space-y-8">
        {sections.map((section) => (
          <section key={section.heading} id={headingId(section.heading)}>
            <h2 className="text-lg font-extrabold tracking-tight sm:text-xl">
              {section.heading}
            </h2>
            <div className="mt-3 space-y-3">
              {section.blocks.map((block, index) => (
                <Block key={`${section.heading}-${index}`} block={block} />
              ))}
            </div>
          </section>
        ))}
      </div>

      <section className="mt-10 rounded-xl2 border border-line bg-paper p-5 shadow-card sm:p-6">
        <h2 className="text-lg font-extrabold tracking-tight">Need help?</h2>
        <p className="mt-2 text-sm leading-6 text-muted">
          Include your booking code if your question is about a specific
          session.
        </p>
        <div className="mt-3 flex flex-col gap-2 text-sm sm:flex-row sm:gap-4">
          {supportEmail ? (
            <a
              href={`mailto:${supportEmail}`}
              className="inline-flex min-h-11 items-center font-semibold text-brand hover:text-brand-dark"
            >
              {supportEmail}
            </a>
          ) : null}
          {supportWhatsapp ? (
            <a
              href={`https://wa.me/${supportWhatsapp.replace(/\D/g, "")}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-11 items-center font-semibold text-brand hover:text-brand-dark"
            >
              Message on WhatsApp
            </a>
          ) : null}
          {!supportEmail && !supportWhatsapp ? (
            <p className="text-muted">
              Support contact details are shown on your booking page and in the
              footer once they are configured.
            </p>
          ) : null}
        </div>
      </section>

      <nav aria-label="Other policies" className="mt-8">
        <h2 className="text-sm font-semibold text-ink">Other policies</h2>
        <ul className="mt-2 flex flex-wrap gap-2">
          {related.map((item) => (
            <li key={item.slug}>
              <Link
                href={policyHref(item.slug)}
                className="inline-flex min-h-11 items-center rounded-full border border-line bg-white px-3 text-sm text-muted hover:text-ink"
              >
                {item.navLabel}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </article>
  );
}
