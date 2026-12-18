import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/seo/JsonLd";
import {
  LandingBody,
  LandingHero,
  LandingSection,
  LinkChips,
} from "@/components/seo/LandingView";
import { findSubject, type SeoSubject } from "@/config/seo-subjects";
import { findUniversityBySlug, type University } from "@/config/universities";
import { getAppUrl } from "@/lib/env";
import {
  breadcrumbJsonLd,
  landingFaqs,
  metaDescription,
  rateSummary,
  tutorListJsonLd,
  type Crumb,
} from "@/lib/seo-landing";
import { getSubjectLanding } from "@/server/services/seo-landing-service";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ subject: string; university: string }> };

async function resolve(params: Params["params"]) {
  const { subject: subjectSlug, university: universitySlug } = await params;
  const subject = findSubject(subjectSlug);
  const university = findUniversityBySlug(universitySlug);
  return subject && university ? { subject, university } : null;
}

function crumbsFor(subject: SeoSubject, university: University): Crumb[] {
  return [
    { name: "Home", path: "/" },
    { name: "Subjects", path: "/subjects" },
    { name: subject.shortName, path: `/subjects/${subject.slug}` },
    { name: university.shortName, path: `/subjects/${subject.slug}/${university.slug}` },
  ];
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const found = await resolve(params);
  if (!found) return { title: "Page not found", robots: { index: false, follow: false } };
  const { subject, university } = found;

  const data = await getSubjectLanding(subject, university);
  const canonical = `${getAppUrl()}/subjects/${subject.slug}/${university.slug}`;
  const title = `${subject.shortName} tutors from ${university.shortName}, ${university.city}`;
  const description = metaDescription(
    data.stats.tutorCount > 0
      ? `${data.stats.tutorCount} verified ${university.shortName} ${data.stats.tutorCount === 1 ? "student teaches" : "students teach"} ${subject.shortName} courses on itakitaa, ${rateSummary(data.stats)}. One-on-one over Google Meet, paid with bKash.`
      : `${subject.shortName} help from ${university.name} students. One-on-one over Google Meet, paid per session with bKash.`,
  );
  return {
    title,
    description,
    alternates: { canonical },
    robots: { index: data.indexable, follow: true },
    openGraph: { type: "website", url: canonical, title: `${title} · itakitaa`, description },
  };
}

export default async function SubjectAtUniversityPage({ params }: Params) {
  const found = await resolve(params);
  if (!found) notFound();
  const { subject, university } = found;

  const data = await getSubjectLanding(subject, university);
  const crumbs = crumbsFor(subject, university);
  const baseUrl = getAppUrl();
  const topic = `${university.shortName} ${subject.shortName}`;

  return (
    <div>
      <JsonLd data={breadcrumbJsonLd(baseUrl, crumbs)} />
      {data.tutors.length > 0 ? (
        <JsonLd
          data={tutorListJsonLd(baseUrl, `${subject.shortName} tutors from ${university.shortName}`, data.tutors)}
        />
      ) : null}

      <LandingHero
        crumbs={crumbs}
        eyebrow={`${university.name} · ${university.city}`}
        title={`${subject.shortName} tutors from ${university.shortName}`}
        lead={`Seniors at ${university.name} who have taken these ${subject.shortName} courses and know how they are taught and examined there. Sessions are one-on-one over Google Meet, so you can join from anywhere.`}
        stats={data.stats}
      />

      <LandingBody
        data={data}
        topic={topic}
        emptyTitle={`No ${subject.shortName} tutors from ${university.shortName} yet`}
        searchHref={`/search?${new URLSearchParams({ university: university.name })}`}
        faqs={landingFaqs({
          topic: subject.shortName,
          stats: data.stats,
          universityName: university.shortName,
        })}
      />

      <LandingSection title="Keep looking" id="related">
        <LinkChips
          links={[
            { href: `/subjects/${subject.slug}`, label: `All ${subject.shortName} tutors` },
            { href: `/universities/${university.slug}`, label: `All ${university.shortName} tutors` },
            ...data.related
              .filter((row) => row.tutorCount > 0)
              .map(({ item, tutorCount }) => ({
                href: `/subjects/${item.slug}/${university.slug}`,
                label: `${item.shortName} at ${university.shortName}`,
                count: tutorCount,
              })),
          ]}
        />
      </LandingSection>
    </div>
  );
}
