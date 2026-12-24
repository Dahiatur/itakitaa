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

type Params = { params: Promise<{ subject: string }> };

function crumbsFor(subject: SeoSubject): Crumb[] {
  return [
    { name: "Home", path: "/" },
    { name: "Subjects", path: "/subjects" },
    { name: subject.shortName, path: `/subjects/${subject.slug}` },
  ];
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const subject = findSubject((await params).subject);
  if (!subject) return { title: "Subject not found", robots: { index: false, follow: false } };

  const data = await getSubjectLanding(subject);
  const canonical = `${getAppUrl()}/subjects/${subject.slug}`;
  const title = `${subject.name} tutors online in Bangladesh`;
  const description = metaDescription(
    data.stats.tutorCount > 0
      ? `${data.stats.tutorCount} verified university ${data.stats.tutorCount === 1 ? "senior teaches" : "seniors teach"} ${subject.shortName} on itakitaa, ${rateSummary(data.stats)}. One-on-one over Google Meet, paid per session with bKash.`
      : `Find a verified university senior for ${subject.name}. One-on-one sessions over Google Meet, paid per session with bKash.`,
  );
  return {
    title,
    description,
    alternates: { canonical },
    robots: { index: data.indexable, follow: true },
    openGraph: { type: "website", url: canonical, title: `${title} · itakitaa`, description },
  };
}

export default async function SubjectPage({ params }: Params) {
  const subject = findSubject((await params).subject);
  if (!subject) notFound();

  const data = await getSubjectLanding(subject);
  const crumbs = crumbsFor(subject);
  const baseUrl = getAppUrl();

  return (
    <div>
      <JsonLd data={breadcrumbJsonLd(baseUrl, crumbs)} />
      {data.tutors.length > 0 ? (
        <JsonLd data={tutorListJsonLd(baseUrl, `${subject.name} tutors`, data.tutors)} />
      ) : null}

      <LandingHero
        crumbs={crumbs}
        eyebrow={`${subject.shortName} tutors`}
        title={`${subject.name} tutors, from students who have taken it`}
        lead={subject.intro}
        stats={data.stats}
      />

      <LandingBody
        data={data}
        topic={subject.shortName}
        emptyTitle={`No ${subject.shortName} tutors yet`}
        searchHref={`/search?${new URLSearchParams({ q: subject.shortName })}`}
        faqs={landingFaqs({ topic: subject.shortName, stats: data.stats })}
      >
        {data.universities.length > 0 ? (
          <LandingSection title={`${subject.shortName} tutors by university`} id="universities">
            <LinkChips
              links={data.universities.map(({ item, tutorCount }) => ({
                href: `/subjects/${subject.slug}/${item.slug}`,
                label: `${item.shortName}, ${item.city}`,
                count: tutorCount,
              }))}
            />
          </LandingSection>
        ) : null}
      </LandingBody>

      {data.related.length > 0 ? (
        <LandingSection title="Related subjects" id="related">
          <LinkChips
            links={data.related.map(({ item, tutorCount }) => ({
              href: `/subjects/${item.slug}`,
              label: item.name,
              count: tutorCount,
            }))}
          />
        </LandingSection>
      ) : null}
    </div>
  );
}
