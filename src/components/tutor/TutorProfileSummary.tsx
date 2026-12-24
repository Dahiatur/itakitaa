/* eslint-disable @next/next/no-img-element */
import type { ReactNode } from "react";
import { ProtectedVideo } from "@/components/kit/ProtectedVideo";

export type TutorProfileSummaryCourse = {
  courseName: string;
  universityCode?: string | null;
};

export function TutorProfileSummary(props: {
  name: string;
  email: string;
  university: string | null;
  department: string | null;
  year: number | null;
  gender: string | null;
  photoUrl: string | null;
  bio: string;
  hourlyRate: number;
  courses: TutorProfileSummaryCourse[];
  videoUrl: string | null;
  meetLink: string | null;
  emailVerified: boolean;
  showMeetLink?: boolean;
  footer?: ReactNode;
}) {
  const studyLine = [props.department, props.university]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="card overflow-hidden">
      <div className="border-b border-line bg-cream/60 p-5">
        <div className="flex items-start gap-4">
          {props.photoUrl ? (
            <img
              src={props.photoUrl}
              alt={`${props.name}'s profile photo`}
              className="h-20 w-20 shrink-0 rounded-full border border-line object-cover"
            />
          ) : (
            <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full border border-dashed border-line bg-white text-xs text-muted">
              No photo
            </div>
          )}

          <div className="min-w-0">
            <h2 className="text-xl font-extrabold tracking-tight">
              {props.name}
            </h2>
            {studyLine ? (
              <p className="mt-1 text-sm text-muted">
                {studyLine}
                {props.year ? ` · Year ${props.year}` : ""}
              </p>
            ) : null}
            <p className="mt-2 inline-flex rounded-full bg-brand-soft px-3 py-1 text-sm font-bold text-brand-dark">
              ৳{props.hourlyRate} / hour
            </p>
          </div>
        </div>
      </div>

      <div className="space-y-5 p-5">
        <div>
          <h3 className="text-sm font-bold uppercase tracking-wide text-muted">
            About
          </h3>
          <p className="mt-2 whitespace-pre-line wrap-anywhere text-sm leading-6">
            {props.bio || "No bio yet."}
          </p>
        </div>

        <div>
          <h3 className="text-sm font-bold uppercase tracking-wide text-muted">
            Courses
          </h3>
          {props.courses.length > 0 ? (
            <ul className="mt-2 flex flex-wrap gap-2">
              {props.courses.map((course) => (
                <li
                  key={`${course.courseName}-${course.universityCode || ""}`}
                  className="rounded-full border border-line bg-cream px-3 py-1 text-sm"
                >
                  {course.courseName}
                  {course.universityCode ? (
                    <span className="text-muted"> · {course.universityCode}</span>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-muted">No courses added yet.</p>
          )}
        </div>

        <div>
          <h3 className="text-sm font-bold uppercase tracking-wide text-muted">
            Demo video
          </h3>
          {props.videoUrl ? (
            <ProtectedVideo
              src={props.videoUrl}
              preload="metadata"
              className="mt-2 w-full max-w-md rounded-xl border border-line bg-black"
            />
          ) : (
            <p className="mt-2 text-sm text-muted">No demo video yet.</p>
          )}
        </div>

        <div>
          <h3 className="text-sm font-bold uppercase tracking-wide text-muted">
            Meeting link
          </h3>
          {props.showMeetLink && props.meetLink ? (
            <p className="mt-2 break-all rounded-xl border border-line bg-cream px-3 py-2 text-sm">
              {props.meetLink}
            </p>
          ) : props.meetLink ? (
            <p className="mt-2 text-sm text-muted">
              Saved and kept private. Students only see it after their payment is
              confirmed.
            </p>
          ) : (
            <p className="mt-2 text-sm text-muted">No Meet link yet.</p>
          )}
        </div>

        <dl className="grid gap-2 border-t border-line pt-4 text-sm sm:grid-cols-2">
          <div className="flex justify-between gap-3 sm:block">
            <dt className="text-muted">Email</dt>
            <dd className="text-right font-medium sm:text-left">
              {props.email}
            </dd>
          </div>
          <div className="flex justify-between gap-3 sm:block">
            <dt className="text-muted">Email verified</dt>
            <dd className="text-right font-medium sm:text-left">
              {props.emailVerified ? "Yes" : "Not yet"}
            </dd>
          </div>
        </dl>

        {props.footer ? (
          <div className="border-t border-line pt-4">{props.footer}</div>
        ) : null}
      </div>
    </div>
  );
}
