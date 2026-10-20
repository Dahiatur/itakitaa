import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { TutorProfileSummary } from "@/components/tutor/TutorProfileSummary";
import { getCurrentUser } from "@/lib/current-user";
import { getMediaUrl } from "@/server/storage";
import { getTutorProfileByUserId } from "@/server/services/tutor-service";

export const metadata: Metadata = {
  title: "Preview your profile",
  robots: { index: false },
};
export const dynamic = "force-dynamic";

const statusCopy: Record<string, string> = {
  DRAFT: "Draft — not submitted yet",
  PENDING_REVIEW: "With our review team",
  APPROVED: "Approved",
  REJECTED: "Needs a small change",
  SUSPENDED: "Paused",
};

export default async function TutorPreviewPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?callbackUrl=/tutor/preview");
  if (user.role !== "TUTOR") redirect("/tutor/profile");
  if (!user.emailVerifiedAt) redirect("/tutor/profile");

  const profile = await getTutorProfileByUserId(user.id);
  if (!profile) redirect("/tutor/profile");

  return (
    <div className="mx-auto max-w-3xl">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="pill bg-cream text-muted">Owner preview</span>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight">
            How students will see you
          </h1>
          <p className="mt-1 text-sm text-muted">
            Only you can see this page. It isn&apos;t public yet.
          </p>
        </div>
        <Link
          href="/tutor/profile"
          className="btn-secondary min-h-10 px-3 py-2 text-sm"
        >
          Back to editor
        </Link>
      </div>

      <div className="card mt-5 flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
        <span className="text-muted">
          Status: <strong className="text-ink">{statusCopy[profile.status]}</strong>
        </span>
        <span className="text-muted">
          ৳{profile.hourlyRate} per hour · {profile.courses.length} course
          {profile.courses.length === 1 ? "" : "s"}
        </span>
      </div>

      {profile.status === "REJECTED" && profile.rejectionReason ? (
        <div className="mt-4 rounded-xl border border-danger/20 bg-danger-soft px-4 py-3 text-sm leading-6 text-danger">
          <p className="font-semibold">Our team asked for a small change</p>
          <p className="mt-1">{profile.rejectionReason}</p>
          <Link href="/tutor/profile" className="mt-2 inline-block font-semibold underline">
            Fix it and resubmit
          </Link>
        </div>
      ) : null}

      {profile.status === "DRAFT" ? (
        <div className="mt-4 rounded-xl border border-line bg-cream px-4 py-3 text-sm leading-6 text-muted">
          This is still a draft. Fill in what&apos;s missing, then submit it for
          review when you&apos;re ready.
        </div>
      ) : null}

      <div className="mt-5">
        <TutorProfileSummary
          name={profile.user.name}
          email={profile.user.email}
          university={profile.user.university}
          department={profile.user.department}
          year={profile.user.year}
          gender={profile.user.gender}
          photoUrl={getMediaUrl(profile.user.avatarKey)}
          bio={profile.bio}
          hourlyRate={profile.hourlyRate}
          courses={profile.courses.map((course) => ({
            courseName: course.courseName,
            universityCode: course.universityCode,
          }))}
          videoUrl={getMediaUrl(profile.demoVideoKey)}
          meetLink={profile.meetLink}
          emailVerified={Boolean(profile.user.emailVerifiedAt)}
        />
      </div>

      <p className="mt-4 text-center text-xs leading-5 text-muted">
        Ratings, reviews, and availability will appear here once sessions begin.
        We never show made-up numbers.
      </p>
    </div>
  );
}
