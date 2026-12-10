import { cache } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PublicTutorProfileView } from "@/components/tutors/PublicTutorProfileView";
import { getAppUrl } from "@/lib/env";
import { dhakaDateLabel, dhakaTimeLabel } from "@/lib/slots";
import { getTutorSlotSummary } from "@/server/services/booking-service";
import { listOpenCohorts } from "@/server/services/cohort-service";
import { getPublicTutorBySlug } from "@/server/services/search-service";
import { isSampleId } from "@/server/demo/sample-content";

export const dynamic = "force-dynamic";

const getTutor = cache((slug: string) => getPublicTutorBySlug(slug));

function absoluteUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  return `${getAppUrl()}${path.startsWith("/") ? "" : "/"}${path}`;
}

function shorten(text: string, max = 155): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max - 1).trimEnd()}…`;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const tutor = await getTutor(slug);

  if (!tutor) {
    return {
      title: "Tutor not found",
      robots: { index: false, follow: false },
    };
  }

  const canonical = `${getAppUrl()}/tutors/${tutor.slug}`;
  const courseList = tutor.courses
    .slice(0, 3)
    .map((course) => course.courseName)
    .join(", ");
  const study = [tutor.department, tutor.university].filter(Boolean).join(" at ");
  const description = shorten(
    [
      `${tutor.name}${study ? `, ${study}` : ""}.`,
      courseList ? `Teaches ${courseList}.` : "",
      `৳${tutor.hourlyRate} per hour.`,
      tutor.bio,
    ]
      .filter(Boolean)
      .join(" "),
  );

  const image = tutor.photoUrl
    ? [{ url: absoluteUrl(tutor.photoUrl), alt: `${tutor.name}'s profile photo` }]
    : undefined;

  return {
    title: `${tutor.name} — tutor profile`,
    description,
    alternates: { canonical },
    robots: { index: true, follow: true },
    openGraph: {
      type: "profile",
      url: canonical,
      title: `${tutor.name} · itakitaa`,
      description,
      images: image,
    },
    twitter: {
      card: "summary",
      title: `${tutor.name} · itakitaa`,
      description,
      images: image?.map((item) => item.url),
    },
  };
}

export default async function TutorProfilePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const tutor = await getTutor(slug);
  if (!tutor) notFound();

  const sample = isSampleId(tutor.id);
  const [summary, cohorts] = await Promise.all([
    sample ? { nextSlot: null } : getTutorSlotSummary(tutor.id),
    listOpenCohorts({ tutorId: tutor.id, take: 6 }).catch(() => []),
  ]);
  const nextSlotLabel = summary.nextSlot
    ? `${dhakaDateLabel(summary.nextSlot.startAt)} at ${dhakaTimeLabel(
        summary.nextSlot.startAt,
      )}`
    : null;

  return (
    <PublicTutorProfileView
      tutor={tutor}
      booking={{
        href: summary.nextSlot ? `/book/${tutor.slug}` : null,
        nextSlotLabel,
        sample,
      }}
      cohorts={cohorts}
    />
  );
}
