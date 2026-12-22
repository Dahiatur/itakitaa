import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { ResendVerificationForm } from "@/components/auth/ResendVerificationForm";
import { SignOutButton } from "@/components/layout/SignOutButton";
import { TutorProfileForm } from "@/components/tutor/TutorProfileForm";
import { TutorProfileSummary } from "@/components/tutor/TutorProfileSummary";
import { getCurrentUser } from "@/lib/current-user";
import { canEditTutorProfile } from "@/lib/tutor-rules";
import { diffTutorProfile } from "@/lib/tutor-edit";
import { getMediaUrl } from "@/server/storage";
import {
  getLatestTutorEdit,
  liveProfileInput,
} from "@/server/services/tutor-edit-service";
import { getTutorProfileByUserId } from "@/server/services/tutor-service";

export const metadata: Metadata = {
  title: "Your tutor profile",
  robots: { index: false },
};
export const dynamic = "force-dynamic";

const dateTime = new Intl.DateTimeFormat("en-BD", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

export default async function TutorProfilePage(props: {
  searchParams: Promise<{ submitted?: string }>;
}) {
  const searchParams = await props.searchParams;
  const user = await getCurrentUser();
  if (!user) redirect("/login?callbackUrl=/tutor/profile");
  if (user.role === "ADMIN") redirect("/admin");

  if (user.role !== "TUTOR") {
    return (
      <div className="mx-auto max-w-xl">
        <div className="card p-6 sm:p-8">
          <span className="pill bg-accent-soft text-accent">Become a tutor</span>
          <h1 className="mt-3 text-2xl font-extrabold tracking-tight">
            Teach what you already know.
          </h1>
          <p className="mt-3 text-sm leading-6 text-muted">
            Tutor accounts are separate from student accounts. They use a
            university email (ending in .edu.bd or .ac.bd), and we read every
            profile before it goes live.
          </p>
          <p className="mt-3 text-sm leading-6 text-muted">
            You&apos;re signed in as a student right now. To apply, create a
            tutor account with your university email.
          </p>
          <div className="mt-5 flex flex-col gap-2 sm:flex-row">
            <Link href="/register?role=tutor" className="btn-primary">
              Create a tutor account
            </Link>
            <Link href="/dashboard" className="btn-secondary">
              Back to dashboard
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!user.emailVerifiedAt) {
    return (
      <div className="mx-auto max-w-xl">
        <div className="card p-6 sm:p-8">
          <span className="pill bg-accent-soft text-accent">One last step</span>
          <h1 className="mt-3 text-2xl font-extrabold tracking-tight">
            Verify your university email first
          </h1>
          <p className="mt-3 text-sm leading-6 text-muted">
            We sent a link to <strong>{user.email}</strong>. Tutors need a
            verified university email before a profile can go live — it&apos;s
            how students know you&apos;re really from their campus.
          </p>
          <div className="mt-5">
            <ResendVerificationForm defaultEmail={user.email} lockedEmail />
          </div>
          <div className="mt-6 border-t border-line pt-5">
            <SignOutButton />
          </div>
        </div>
      </div>
    );
  }

  const profile = await getTutorProfileByUserId(user.id);
  const approved = profile?.status === "APPROVED";
  const editable = !profile || canEditTutorProfile(profile.status) || approved;
  const submittedNow =
    searchParams.submitted === "1" && profile?.status === "PENDING_REVIEW";

  // An approved tutor's form starts from what they last sent, so a waiting or
  // turned-down change isn't lost. The live profile is what students see.
  const edit = approved ? await getLatestTutorEdit(profile.id) : null;
  const unsettled =
    edit && (edit.status === "PENDING" || edit.status === "REJECTED") ? edit : null;
  const live = profile ? liveProfileInput(profile) : null;
  const draft = unsettled?.proposed ?? live;
  const waitingFields =
    unsettled?.status === "PENDING" && live && unsettled.proposed
      ? diffTutorProfile(live, unsettled.proposed).map((change) => change.label)
      : [];

  const photoKey = draft?.photoKey ?? user.avatarKey ?? null;
  const videoKey = draft?.demoVideoKey ?? null;
  const photoUrl = getMediaUrl(user.avatarKey);
  const videoUrl = getMediaUrl(profile?.demoVideoKey);

  const initial = {
    name: user.name,
    email: user.email,
    bio: draft?.bio ?? "",
    hourlyRate: draft?.hourlyRate ?? 150,
    meetLink: draft?.meetLink ?? "",
    university: draft?.university || (user.university ?? ""),
    department: draft?.department || (user.department ?? ""),
    year: draft?.year || (user.year ?? null),
    gender: (draft?.gender ?? user.gender ?? "") as
      | "MALE"
      | "FEMALE"
      | "OTHER"
      | "",
    photoKey,
    photoUrl: getMediaUrl(photoKey),
    demoVideoKey: videoKey,
    demoVideoUrl: getMediaUrl(videoKey),
    courses: draft?.courses ?? [],
  };

  return (
    <div className="mx-auto max-w-3xl">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="pill bg-brand-soft text-brand-dark">Tutor</span>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight">
            Your tutor profile
          </h1>
          <p className="mt-1 text-sm text-muted">
            {approved
              ? "Change anything below. We check it before students see it."
              : "This is what students will see once it\u0027s approved."}
          </p>
        </div>
        {profile ? (
          <Link
            href="/tutor/preview"
            className="btn-secondary min-h-10 px-3 py-2 text-sm"
          >
            Open preview
          </Link>
        ) : null}
      </div>

      {submittedNow ? (
        <div className="success-box mt-5">
          Sent! We&apos;ll read your profile and email you as soon as
          we&apos;re done.
        </div>
      ) : null}

      {profile?.status === "PENDING_REVIEW" ? (
        <div className="card mt-5 border-brand/30 bg-brand-soft/50 p-5">
          <h2 className="text-lg font-bold text-brand-dark">
            Under review
          </h2>
          <p className="mt-1 text-sm leading-6 text-brand-dark/90">
            We received your profile on {dateTime.format(profile.updatedAt)}.
            It can&apos;t be edited during review, which usually takes a short
            while.
          </p>
          <Link
            href="/tutor/preview"
            className="btn-secondary mt-3 min-h-10 px-3 py-2 text-sm"
          >
            Preview your profile
          </Link>
        </div>
      ) : null}

      {profile?.status === "APPROVED" ? (
        <div className="card mt-5 border-brand/30 bg-brand-soft/50 p-5">
          <h2 className="text-lg font-bold text-brand-dark">
            Your profile is approved
          </h2>
          <p className="mt-1 text-sm leading-6 text-brand-dark/90">
            {profile.approvedAt
              ? `Approved on ${dateTime.format(profile.approvedAt)}. `
              : ""}
            Students can now find you in search and book your open hours.
            Please keep your Google Meet link up to date.
          </p>
        </div>
      ) : null}

      {waitingFields.length > 0 && unsettled ? (
        <div className="card mt-5 border-highlight p-5" role="status">
          <h2 className="text-lg font-bold">Changes waiting for review</h2>
          <p className="mt-1 text-sm leading-6 text-muted">
            Sent {dateTime.format(unsettled.createdAt)}: {waitingFields.join(", ")}.
            Students still see your current profile. You can keep editing below;
            sending again replaces what&apos;s waiting.
          </p>
        </div>
      ) : null}

      {profile?.status === "SUSPENDED" ? (
        <div className="card mt-5 border-danger/20 bg-danger-soft p-5">
          <h2 className="text-lg font-bold text-danger">Your profile is suspended</h2>
          <p className="mt-1 text-sm leading-6 text-danger">
            Please contact support and we&apos;ll help resolve this. You
            won&apos;t need to start over.
          </p>
        </div>
      ) : null}

      {profile && !editable ? (
        <div className="mt-5">
          <TutorProfileSummary
            name={profile.user.name}
            email={profile.user.email}
            university={profile.user.university}
            department={profile.user.department}
            year={profile.user.year}
            gender={profile.user.gender}
            photoUrl={photoUrl}
            bio={profile.bio}
            hourlyRate={profile.hourlyRate}
            courses={profile.courses.map((course) => ({
              courseName: course.courseName,
              universityCode: course.universityCode,
            }))}
            videoUrl={videoUrl}
            meetLink={profile.meetLink}
            emailVerified={Boolean(profile.user.emailVerifiedAt)}
          />
        </div>
      ) : null}

      {editable ? (
        <div className="mt-6">
          {approved ? null : (
          <div className="card mb-5 p-5">
            <h2 className="text-base font-bold">Before you submit</h2>
            <ul className="mt-2 space-y-1 text-sm leading-6 text-muted">
              <li>• A clear photo and a short bio</li>
              <li>• At least one course you can teach</li>
              <li>• A demo video (under 50 MB)</li>
              <li>• Your personal https://meet.google.com/… link</li>
              <li>• A rate between ৳150 and ৳350 per hour</li>
              <li>• A verified university email</li>
            </ul>
          </div>
          )}

          <TutorProfileForm
            live={approved}
            initial={initial}
            rejectionReason={
              profile?.status === "REJECTED"
                ? profile.rejectionReason
                : unsettled?.status === "REJECTED"
                  ? unsettled.reason
                  : null
            }
          />
        </div>
      ) : null}
    </div>
  );
}
