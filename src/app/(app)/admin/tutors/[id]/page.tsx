import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { AdminTutorActions } from "@/components/admin/AdminTutorActions";
import { TutorProfileSummary } from "@/components/tutor/TutorProfileSummary";
import { getCurrentUser } from "@/lib/current-user";
import { getTutorApprovalBlockers } from "@/lib/tutor-rules";
import { isUniversityEmail } from "@/config/universities";
import { getMediaUrl } from "@/server/storage";
import {
  getTutorProfileById,
  readinessFromProfile,
} from "@/server/services/tutor-service";

export const metadata: Metadata = {
  title: "Review tutor",
  robots: { index: false },
};
export const dynamic = "force-dynamic";

const dateTime = new Intl.DateTimeFormat("en-BD", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

const statusStyle: Record<string, string> = {
  PENDING_REVIEW: "bg-accent-soft text-accent",
  APPROVED: "bg-brand-soft text-brand-dark",
  REJECTED: "bg-danger-soft text-danger",
  DRAFT: "bg-cream text-muted",
  SUSPENDED: "bg-danger-soft text-danger",
};

export default async function AdminTutorDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) redirect(`/login?callbackUrl=/admin/tutors/${id}`);
  if (user.role !== "ADMIN") notFound();

  const profile = await getTutorProfileById(id);
  if (!profile) notFound();

  const blockers = getTutorApprovalBlockers(readinessFromProfile(profile));
  const isPending = profile.status === "PENDING_REVIEW";

  return (
    <div className="mx-auto max-w-4xl">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="pill bg-brand-soft text-brand-dark">Admin</span>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight">
            {profile.user.name}
          </h1>
          <p className="mt-1 text-sm text-muted">
            Joined {dateTime.format(profile.user.createdAt)} ·{" "}
            <span
              className={`pill ${statusStyle[profile.status] ?? "bg-cream text-muted"}`}
            >
              {profile.status.replace("_", " ").toLowerCase()}
            </span>
          </p>
        </div>
        <Link
          href="/admin/tutors"
          className="btn-secondary min-h-10 px-3 py-2 text-sm"
        >
          Back to queue
        </Link>
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-[1fr_320px]">
        <div>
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
            showMeetLink
          />
        </div>

        <div className="space-y-4">
          <div className="card p-5 text-sm">
            <h2 className="text-base font-bold">Approval checks</h2>
            <ul className="mt-3 space-y-2">
              <CheckRow ok={Boolean(profile.user.avatarKey)} label="Photo" />
              <CheckRow ok={profile.bio.trim().length >= 60} label="Bio" />
              <CheckRow
                ok={profile.courses.length >= 1}
                label="At least one course"
              />
              <CheckRow
                ok={Boolean(profile.demoVideoKey)}
                label="Demo video"
              />
              <CheckRow ok={Boolean(profile.meetLink)} label="Meet link" />
              <CheckRow
                ok={profile.hourlyRate >= 150 && profile.hourlyRate <= 350}
                label="Rate in range"
              />
              <CheckRow
                ok={Boolean(profile.user.emailVerifiedAt)}
                label="Email verified"
              />
              <CheckRow
                ok={
                  Boolean(profile.user.emailVerifiedAt) &&
                  isUniversityEmail(profile.user.email)
                }
                label="University email"
              />
            </ul>
            <p className="mt-3 text-xs leading-5 text-muted">
              The server re-checks these before approving. If anything is
              missing, approve is disabled.
            </p>
          </div>

          {isPending ? (
            <AdminTutorActions
              tutorId={profile.id}
              canApprove={blockers.length === 0}
              blockers={blockers}
            />
          ) : (
            <div className="card p-5 text-sm leading-6 text-muted">
              <h2 className="text-base font-bold text-ink">Already reviewed</h2>
              <p className="mt-2">
                This profile is{" "}
                <strong className="text-ink">
                  {profile.status.replace("_", " ").toLowerCase()}
                </strong>{" "}
                as of {dateTime.format(profile.updatedAt)}.
              </p>
              {profile.status === "REJECTED" && profile.rejectionReason ? (
                <p className="mt-3 rounded-xl border border-line bg-cream px-3 py-2 text-danger">
                  {profile.rejectionReason}
                </p>
              ) : null}
              {profile.status === "APPROVED" && profile.approvedAt ? (
                <p className="mt-2">
                  Approved on {dateTime.format(profile.approvedAt)}.
                </p>
              ) : null}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function CheckRow({ ok, label }: { ok: boolean; label: string }) {
  return (
    <li className="flex items-center justify-between gap-3">
      <span>{label}</span>
      <span
        className={`pill ${
          ok ? "bg-brand-soft text-brand-dark" : "bg-danger-soft text-danger"
        }`}
      >
        {ok ? "Ready" : "Missing"}
      </span>
    </li>
  );
}
