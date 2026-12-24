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
  { name: "Subjects", path: "/subjects" },
];

export async function generateMetadata(): Promise<Metadata> {
  const hub = await getLandingHub();
  const canonical = `${getAppUrl()}/subjects`;
  const description =
    "Online tutors by subject: EEE, CSE, maths, physics, accounting and more, taught one-on-one over Google Meet by verified university seniors in Bangladesh.";
  return {
    title: "Tutors by subject",
    description,
    alternates: { canonical },
    robots: { index: !hub.sample, follow: true },
    openGraph: { type: "website", url: canonical, title: "Tutors by subject · itakitaa", description },
  };
}

export default async function SubjectsPage() {
  const hub = await getLandingHub();
  return (
    <div>
      <JsonLd data={breadcrumbJsonLd(getAppUrl(), crumbs)} />
      <section className="ruled border-b border-rule">
        <div className="container-page pb-8 pt-6 sm:pb-12 sm:pt-10">
          <Breadcrumbs crumbs={crumbs} />
          <p className="mt-5 font-semibold text-ballpoint">Subjects</p>
          <h1 className="mt-2 text-display font-bold">Find a tutor by subject</h1>
          <p className="mt-3 max-w-2xl text-muted">
            Every tutor is a university student who has passed the course they
            teach. Choose a subject to see their rates, reviews and the courses
            they cover.
          </p>
        </div>
      </section>
      <section className="container-page py-8 sm:py-10" aria-label="Subjects">
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {hub.subjects.map(({ item, tutorCount }) => (
            <li key={item.slug}>
              <Link
                href={`/subjects/${item.slug}`}
                className="lift flex h-full flex-col rounded-card border border-rule bg-paper p-4 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ballpoint"
              >
                <span className="text-small font-semibold text-ballpoint">{item.shortName}</span>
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
          Looking for seniors from your own campus?{" "}
          <Link href="/universities" className="font-semibold text-ballpoint underline-offset-2 hover:underline">
            Browse tutors by university
          </Link>
          .
        </p>
      </section>
    </div>
  );
}
