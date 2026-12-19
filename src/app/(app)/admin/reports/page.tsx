import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { AdminReportActions } from "@/components/admin/AdminReportActions";
import { chatReportCategoryLabels } from "@/config/chat";
import { adminCan } from "@/lib/admin-permissions";
import { getCurrentUser } from "@/lib/current-user";
import {
  listOpenReports,
  listRecentResolvedReports,
} from "@/server/services/chat-queries";

export const metadata: Metadata = {
  title: "Safety reports",
  robots: { index: false },
};
export const dynamic = "force-dynamic";

const dateTime = new Intl.DateTimeFormat("en-BD", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

const reportStatusStyle: Record<string, string> = {
  OPEN: "bg-accent-soft text-accent",
  REVIEWING: "bg-accent-soft text-accent",
  RESOLVED: "bg-brand-soft text-brand-dark",
  DISMISSED: "bg-cream text-muted",
};

export default async function AdminReportsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?callbackUrl=/admin/reports");
  if (!adminCan(user, "safety.manage")) notFound();

  const [openReports, recentReports] = await Promise.all([
    listOpenReports(),
    listRecentResolvedReports(),
  ]);

  return (
    <div className="mx-auto max-w-4xl">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="pill bg-brand-soft text-brand-dark">Admin</span>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight">
            Safety reports
          </h1>
          <p className="mt-1 text-sm leading-6 text-muted">
            Read the full chat before acting. A report is a person asking for
            help, not proof of wrongdoing.
          </p>
        </div>
        <Link
          href="/admin"
          className="btn-secondary min-h-10 px-3 py-2 text-sm"
        >
          Back to console
        </Link>
      </div>

      <section className="mt-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold">Waiting for review</h2>
          <span className="pill bg-cream text-muted">
            {openReports.length} report{openReports.length === 1 ? "" : "s"}
          </span>
        </div>

        {openReports.length === 0 ? (
          <div className="card mt-3 p-6 text-sm leading-6 text-muted">
            No open reports. When a student or tutor reports a chat, it appears
            here with the booking transcript.
          </div>
        ) : (
          <ul className="mt-3 space-y-3">
            {openReports.map((report) => (
              <li key={report.id} className="card p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <span className="pill bg-danger-soft text-danger">
                      {chatReportCategoryLabels[report.category]}
                    </span>
                    <p className="mt-2 text-sm font-semibold">
                      {report.reporter.name}{" "}
                      <span className="font-normal text-muted">
                        ({report.reporter.role.toLowerCase()}) reported{" "}
                        {report.reportedUser.name} (
                        {report.reportedUser.role.toLowerCase()})
                      </span>
                    </p>
                    <p className="mt-1 text-xs text-muted">
                      {report.booking.code} · {report.booking.courseName} ·{" "}
                      {dateTime.format(report.createdAt)} (Dhaka)
                    </p>
                  </div>
                  <span
                    className={`pill ${
                      reportStatusStyle[report.status] ?? "bg-cream text-muted"
                    }`}
                  >
                    {report.status.toLowerCase()}
                  </span>
                </div>

                <div className="mt-3 rounded-xl border border-line bg-cream/60 px-3 py-2.5 text-sm leading-6">
                  {report.details ? (
                    <p className="whitespace-pre-wrap wrap-break-word">
                      {report.details}
                    </p>
                  ) : (
                    <p className="text-muted">No note was added.</p>
                  )}
                </div>

                <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                  <div>
                    <dt className="text-muted">Reporter email</dt>
                    <dd className="break-all font-medium">
                      {report.reporter.email}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted">Reported email</dt>
                    <dd className="break-all font-medium">
                      {report.reportedUser.email}
                    </dd>
                  </div>
                </dl>

                <div className="mt-3 flex justify-end">
                  <Link
                    href={`/admin/bookings/${report.booking.id}#chat`}
                    className="btn-primary min-h-9 px-3 py-1.5 text-sm"
                  >
                    Open transcript
                  </Link>
                </div>

                <AdminReportActions
                  reportId={report.id}
                  reportedUserId={report.reportedUser.id}
                  reportedUserName={report.reportedUser.name}
                  reportedUserIsAdmin={report.reportedUser.role === "ADMIN"}
                />
              </li>
            ))}
          </ul>
        )}
      </section>

      {recentReports.length > 0 ? (
        <section className="mt-8">
          <h2 className="text-lg font-bold">Recently reviewed</h2>
          <ul className="mt-3 space-y-2">
            {recentReports.map((report) => (
              <li
                key={report.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-paper px-4 py-3 text-sm"
              >
                <div>
                  <p className="font-medium">
                    {report.booking.code} ·{" "}
                    {chatReportCategoryLabels[report.category]}
                  </p>
                  <p className="text-xs text-muted">
                    {report.reporter.name} reported {report.reportedUser.name} ·{" "}
                    {report.resolvedAt
                      ? dateTime.format(report.resolvedAt)
                      : "—"}
                  </p>
                  {report.resolutionNote ? (
                    <p className="mt-1 max-w-xl text-xs text-muted">
                      {report.resolutionNote}
                    </p>
                  ) : null}
                </div>
                <span
                  className={`pill ${
                    reportStatusStyle[report.status] ?? "bg-cream text-muted"
                  }`}
                >
                  {report.status.toLowerCase()}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
