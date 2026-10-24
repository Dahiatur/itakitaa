/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { getCurrentUser } from "@/lib/current-user";
import { getMediaUrl } from "@/server/storage";
import {
  listRecentlyReviewedTutors,
  listTutorsForReview,
} from "@/server/services/tutor-service";

export const metadata: Metadata = {
  title: "Tutor verification",
  robots: { index: false },
};
export const dynamic = "force-dynamic";

const dateTime = new Intl.DateTimeFormat("en-BD", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

const statusStyle: Record<string, string> = {
  APPROVED: "bg-brand-soft text-brand-dark",
  REJECTED: "bg-danger-soft text-danger",
};

export default async function AdminTutorsPage(props: {
  searchParams: Promise<{ approved?: string; rejected?: string }>;
}) {
  const searchParams = await props.searchParams;
  const user = await getCurrentUser();
  if (!user) redirect("/login?callbackUrl=/admin/tutors");
  if (user.role !== "ADMIN") notFound();

  const [pending, recent] = await Promise.all([
    listTutorsForReview(),
    listRecentlyReviewedTutors(),
  ]);

  return (
    <div className="mx-auto max-w-4xl">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="pill bg-brand-soft text-brand-dark">Admin</span>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight">
            Tutor verification
          </h1>
          <p className="mt-1 text-sm text-muted">
            Read the profile, watch a little of the demo video, then approve or
            ask for a change.
          </p>
        </div>
        <Link
          href="/admin"
          className="btn-secondary min-h-10 px-3 py-2 text-sm"
        >
          Back to console
        </Link>
      </div>

      {searchParams.approved === "1" ? (
        <div className="success-box mt-5">
          Approved. We emailed the tutor the good news.
        </div>
      ) : null}
      {searchParams.rejected === "1" ? (
        <div className="success-box mt-5">
          Note sent. The tutor can fix it and resubmit.
        </div>
      ) : null}

      <section className="mt-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold">Waiting for review</h2>
          <span className="pill bg-cream text-muted">
            {pending.length} profile{pending.length === 1 ? "" : "s"}
          </span>
        </div>

        {pending.length === 0 ? (
          <div className="card mt-3 p-6 text-sm leading-6 text-muted">
            Nothing is waiting right now. The queue is clear — submitted profiles
            will show up here in the order they arrived.
          </div>
        ) : (
          <ul className="mt-3 space-y-3">
            {pending.map((profile) => {
              const photoUrl = getMediaUrl(profile.user.avatarKey);
              return (
                <li key={profile.id} className="card p-4">
                  <div className="flex items-start gap-3">
                    {photoUrl ? (
                      <img
                        src={photoUrl}
                        alt=""
                        className="h-14 w-14 shrink-0 rounded-full border border-line object-cover"
                      />
                    ) : (
                      <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-dashed border-line bg-cream text-[10px] text-muted">
                        No photo
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="font-bold">{profile.user.name}</p>
                          <p className="text-sm text-muted">
                            {[profile.user.department, profile.user.university]
                              .filter(Boolean)
                              .join(" · ")}
                          </p>
                        </div>
                        <span className="pill bg-cream text-muted">
                          ৳{profile.hourlyRate}/hr
                        </span>
                      </div>

                      <p className="mt-2 line-clamp-2 text-sm text-muted">
                        {profile.bio}
                      </p>

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                        <span>
                          {profile.courses.length} course
                          {profile.courses.length === 1 ? "" : "s"} · submitted{" "}
                          {dateTime.format(profile.updatedAt)}
                        </span>
                        <Link
                          href={`/admin/tutors/${profile.id}`}
                          className="btn-primary min-h-9 px-3 py-1.5 text-sm"
                        >
                          Review profile
                        </Link>
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {recent.length > 0 ? (
        <section className="mt-8">
          <h2 className="text-lg font-bold">Recently reviewed</h2>
          <ul className="mt-3 space-y-2">
            {recent.map((profile) => (
              <li
                key={profile.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-paper px-4 py-3 text-sm"
              >
                <div>
                  <p className="font-medium">{profile.user.name}</p>
                  <p className="text-xs text-muted">
                    {dateTime.format(profile.updatedAt)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`pill ${
                      statusStyle[profile.status] ?? "bg-cream text-muted"
                    }`}
                  >
                    {profile.status === "APPROVED" ? "Approved" : "Rejected"}
                  </span>
                  <Link
                    href={`/admin/tutors/${profile.id}`}
                    className="text-sm font-semibold text-brand"
                  >
                    View
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
