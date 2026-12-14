import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/seo/JsonLd";
import {
  LandingBody,
  LandingHero,
  LandingSection,
  LinkChips,
} from "@/components/seo/LandingView";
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
import { getUniversityLanding } from "@/server/services/seo-landing-service";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ university: string }> };

function crumbsFor(university: University): Crumb[] {
  return [
    { name: "Home", path: "/" },
    { name: "Universities", path: "/universities" },
    { name: university.shortName, path: `/universities/${university.slug}` },
  ];
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const university = findUniversityBySlug((await params).university);
  if (!university) return { title: "University not found", robots: { index: false, follow: false } };

  const data = await getUniversityLanding(university);
  const canonical = `${getAppUrl()}/universities/${university.slug}`;
  const title = `${university.shortName} tutors: verified seniors from ${university.shortName}, ${university.city}`;
  const topSubjects = data.subjects.slice(0, 3).map(({ item }) => item.shortName).join(", ");
  const description = metaDescription(
    data.stats.tutorCount > 0
      ? `${data.stats.tutorCount} verified ${university.shortName} ${data.stats.tutorCount === 1 ? "student tutors" : "students tutor"}${topSubjects ? ` ${topSubjects} and more` : ""} on itakitaa, ${rateSummary(data.stats)}. One-on-one over Google Meet.`
      : `Course help from verified ${university.name} students. One-on-one over Google Meet, paid per session with bKash.`,
  );
  return {
    title,
    description,
    alternates: { canonical },
    robots: { index: data.indexable, follow: true },
    openGraph: { type: "website", url: canonical, title: `${title} · itakitaa`, description },
  };
}

export default async function UniversityPage({ params }: Params) {
  const university = findUniversityBySlug((await params).university);
  if (!university) notFound();

  const data = await getUniversityLanding(university);
  const crumbs = crumbsFor(university);
  const baseUrl = getAppUrl();

  return (
    <div>
      <JsonLd data={breadcrumbJsonLd(baseUrl, crumbs)} />
      {data.tutors.length > 0 ? (
        <JsonLd data={tutorListJsonLd(baseUrl, `${university.shortName} tutors`, data.tutors)} />
      ) : null}

      <LandingHero
        crumbs={crumbs}
        eyebrow={`${university.name} · ${university.city}`}
        title={`Tutors from ${university.shortName}`}
        lead={`Seniors at ${university.name} who have already taken your courses, often with the same teachers and question patterns. Every tutor signed up with a ${university.shortName} email address and was reviewed by our team. Sessions are one-on-one over Google Meet.`}
        stats={data.stats}
      />

      <LandingBody
        data={data}
        topic={university.shortName}
        emptyTitle={`No ${university.shortName} tutors yet`}
        searchHref={`/search?${new URLSearchParams({ university: university.name })}`}
        faqs={landingFaqs({
          topic: university.shortName,
          stats: data.stats,
          universityName: university.shortName,
        })}
      >
        {data.subjects.length > 0 ? (
          <LandingSection title={`Subjects at ${university.shortName}`} id="subjects">
            <LinkChips
              links={data.subjects.map(({ item, tutorCount }) => ({
                href: `/subjects/${item.slug}/${university.slug}`,
                label: item.name,
                count: tutorCount,
              }))}
            />
          </LandingSection>
        ) : null}
      </LandingBody>

      <LandingSection title="Other universities" id="related">
        <LinkChips links={[{ href: "/universities", label: "All universities" }]} />
      </LandingSection>
    </div>
  );
}
