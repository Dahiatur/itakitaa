import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { getCurrentUser } from "@/lib/current-user";
import { prisma } from "@/lib/db";

export const metadata: Metadata = { title: "Admin" };
export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?callbackUrl=/admin");
  if (user.role !== "ADMIN") notFound();

  const [
    pendingTutors,
    submittedPayments,
    pendingPayouts,
    openReports,
    openFlags,
    openDisputes,
  ] = await Promise.all([
    prisma.tutorProfile.count({ where: { status: "PENDING_REVIEW" } }),
    prisma.payment.count({ where: { status: "SUBMITTED" } }),
    prisma.payout.count({ where: { status: "PENDING" } }),
    prisma.chatReport.count({ where: { status: "OPEN" } }),
    prisma.fraudFlag.count({ where: { status: "OPEN" } }),
    prisma.dispute.count({ where: { status: "OPEN" } }),
  ]);

  const queues = [
    { label: "Tutor verifications", value: pendingTutors },
    { label: "Payments to confirm", value: submittedPayments },
    { label: "Payouts to send", value: pendingPayouts },
    { label: "Open disputes", value: openDisputes },
    { label: "Flagged messages", value: openFlags },
    { label: "Safety reports", value: openReports },
  ];

  return (
    <div className="mx-auto max-w-4xl">
      <span className="pill bg-brand-soft text-brand-dark">Admin</span>
      <h1 className="mt-2 text-3xl font-extrabold tracking-tight">
        Admin console
      </h1>
      <p className="mt-1 text-sm text-muted">
        Live queue counts. Action screens arrive in later milestones.
      </p>

      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {queues.map((queue) => (
          <div key={queue.label} className="card p-4">
            <p className="text-3xl font-extrabold">{queue.value}</p>
            <p className="mt-1 text-sm text-muted">{queue.label}</p>
          </div>
        ))}
      </div>

      <div className="card mt-6 p-5 text-sm leading-6 text-muted">
        Milestone 1 is in place: accounts, email verification, roles, and the
        database schema. The action queues are wired to real data as each
        milestone lands.
      </div>
    </div>
  );
}
