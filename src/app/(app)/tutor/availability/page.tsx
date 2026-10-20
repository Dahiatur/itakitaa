import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { AvailabilityEditor } from "@/components/tutor/AvailabilityEditor";
import {
  DAY_LABELS,
  formatMinuteLabel,
} from "@/lib/availability";
import { getCurrentUser } from "@/lib/current-user";
import { getTutorProfileByUserId } from "@/server/services/tutor-service";
import { listAvailability } from "@/server/services/availability-service";

export const metadata: Metadata = {
  title: "Weekly availability",
  robots: { index: false },
};
export const dynamic = "force-dynamic";

const statusNote: Record<string, string> = {
  DRAFT:
    "Finish your profile and send it for review first. Availability opens as soon as you're approved.",
  PENDING_REVIEW:
    "Your profile is with our review team right now. Availability opens as soon as you're approved.",
  REJECTED:
    "Once your profile is approved, you can publish weekly hours here.",
  SUSPENDED:
    "Your profile is paused right now, so students can't book these hours. Please contact support so we can sort it out together.",
};

export default async function TutorAvailabilityPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?callbackUrl=/tutor/availability");

  if (user.role !== "TUTOR") {
    return (
      <div className="mx-auto max-w-xl">
        <div className="card p-6 sm:p-8">
          <span className="pill bg-accent-soft text-accent">Tutors only</span>
          <h1 className="mt-3 text-2xl font-extrabold tracking-tight">
            Weekly availability
          </h1>
          <p className="mt-3 text-sm leading-6 text-muted">
            Only tutor accounts publish teaching hours. You&apos;re signed in as
            a student right now.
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

  const profile = await getTutorProfileByUserId(user.id);

  if (!profile) {
    return (
      <div className="mx-auto max-w-xl">
        <div className="card p-6 sm:p-8">
          <span className="pill bg-accent-soft text-accent">One step first</span>
          <h1 className="mt-3 text-2xl font-extrabold tracking-tight">
            Build your tutor profile
          </h1>
          <p className="mt-3 text-sm leading-6 text-muted">
            Add your bio, courses, rate, and demo video. Once a human approves
            your profile, you can publish the hours students can book.
          </p>
          <Link href="/tutor/profile" className="btn-primary mt-5">
            Open your tutor profile
          </Link>
        </div>
      </div>
    );
  }

  const windows = await listAvailability(user.id);
  const approved = profile.status === "APPROVED";

  return (
    <div className="mx-auto max-w-3xl">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="pill bg-brand-soft text-brand-dark">Tutor</span>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight">
            Weekly availability
          </h1>
          <p className="mt-1 text-sm text-muted">
            Your safety window. Students only see times inside these hours.
          </p>
        </div>
        <Link
          href="/tutor/profile"
          className="btn-secondary min-h-10 px-3 py-2 text-sm"
        >
          Back to profile
        </Link>
      </div>

      {!approved ? (
        <div className="card mt-6 border-accent/30 bg-accent-soft/60 p-5">
          <h2 className="text-lg font-bold text-ink">
            {profile.status === "SUSPENDED"
              ? "Availability is paused"
              : "Availability opens after approval"}
          </h2>
          <p className="mt-1 text-sm leading-6 text-muted">
            {statusNote[profile.status] ??
              "Availability opens once your profile is approved."}
          </p>

          {windows.length > 0 ? (
            <div className="mt-4">
              <h3 className="text-sm font-bold">Your saved hours</h3>
              <ul className="mt-2 space-y-1 text-sm text-muted">
                {windows.map((window) => (
                  <li key={window.id}>
                    {DAY_LABELS[window.dayOfWeek]}{" "}
                    {formatMinuteLabel(window.startMinute)}–
                    {formatMinuteLabel(window.endMinute)}
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-xs text-muted">
                These are saved but not visible to students while your profile
                is {profile.status.toLowerCase().replace("_", " ")}.
              </p>
            </div>
          ) : null}

          <Link
            href="/tutor/profile"
            className="btn-secondary mt-4 min-h-10 px-3 py-2 text-sm"
          >
            Go to your profile
          </Link>
        </div>
      ) : (
        <div className="card mt-6 p-5 sm:p-6">
          <AvailabilityEditor initialWindows={windows} />
        </div>
      )}
    </div>
  );
}
