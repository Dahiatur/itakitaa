import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs } from "@/components/seo/LandingView";
import { JsonLd } from "@/components/seo/JsonLd";
import { getAppUrl } from "@/lib/env";
import { breadcrumbJsonLd, type Crumb } from "@/lib/seo-landing";
import { getLandingHub } from "@/server/services/seo-landing-service";

export const dynamic = "force-dynamic";

const crumbs: Crumb[] = [
  { name: "Home", path: "/" },
  { name: "Universities", path: "/universities" },
];

export async function generateMetadata(): Promise<Metadata> {
  const hub = await getLandingHub();
  const canonical = `${getAppUrl()}/universities`;
  const description =
    "Find a tutor from your own university: SUST, BUET, DU, BRACU, NSU and more. Verified seniors, one-on-one over Google Meet.";
  return {
    title: "Tutors by university",
    description,
    alternates: { canonical },
    robots: { index: !hub.sample, follow: true },
    openGraph: { type: "website", url: canonical, title: "Tutors by university · itakitaa", description },
  };
}

export default async function UniversitiesPage() {
  const hub = await getLandingHub();
  return (
    <div>
      <JsonLd data={breadcrumbJsonLd(getAppUrl(), crumbs)} />
      <section className="ruled border-b border-rule">
        <div className="container-page pb-8 pt-6 sm:pb-12 sm:pt-10">
          <Breadcrumbs crumbs={crumbs} />
          <p className="mt-5 font-semibold text-ballpoint">Universities</p>
          <h1 className="mt-2 text-display font-bold">Find a tutor from your university</h1>
          <p className="mt-3 max-w-2xl text-muted">
            A senior from your own campus knows your syllabus, your teachers and
            how exams are set. Each tutor signed up with their university email.
          </p>
        </div>
      </section>
      <section className="container-page py-8 sm:py-10" aria-label="Universities">
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {hub.universities.map(({ item, tutorCount }) => (
            <li key={item.slug}>
              <Link
                href={`/universities/${item.slug}`}
                className="lift flex h-full flex-col rounded-card border border-rule bg-paper p-4 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ballpoint"
              >
                <span className="text-small font-semibold text-ballpoint">
                  {item.shortName} · {item.city}
                </span>
                <span className="mt-1 text-title font-bold">{item.name}</span>
                <span className="mt-2 text-small text-muted">
                  {tutorCount === 0
                    ? "Tutors coming soon"
                    : `${tutorCount} ${tutorCount === 1 ? "tutor" : "tutors"}`}
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <p className="mt-8 text-muted">
          Or{" "}
          <Link href="/subjects" className="font-semibold text-ballpoint underline-offset-2 hover:underline">
            browse tutors by subject
          </Link>
          .
        </p>
      </section>
    </div>
  );
}
