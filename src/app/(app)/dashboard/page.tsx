import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getCurrentUser } from "@/lib/current-user";
import { ResendVerificationForm } from "@/components/auth/ResendVerificationForm";
import { SignOutButton } from "@/components/layout/SignOutButton";
import { AccountCard, Panel } from "@/components/dashboard";
import { StudentDashboard } from "@/components/dashboard/StudentDashboard";
import { TutorDashboard } from "@/components/dashboard/TutorDashboard";
import { Badge, ButtonLink } from "@/components/kit";
import { dhakaDateLabel } from "@/lib/slots";

export const metadata: Metadata = { title: "Dashboard" };
export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?callbackUrl=/dashboard");

  if (!user.emailVerifiedAt) {
    return (
      <div className="mx-auto max-w-xl">
        <div className="rounded-card border border-rule p-6 sm:p-8">
          <Badge tone="highlight">One more step</Badge>
          <h1 className="mt-3 text-[1.75rem] font-bold">
            Verify your email, {user.name.split(" ")[0]}
          </h1>
          <p className="mt-3 text-sm leading-6 text-muted">
            We&apos;ve sent a verification link to <strong>{user.email}</strong>
            . If you can&apos;t find it, please check your spam folder.
          </p>
          <div className="mt-5">
            <ResendVerificationForm defaultEmail={user.email} lockedEmail />
          </div>
          <div className="mt-6 border-t border-rule pt-5">
            <SignOutButton />
          </div>
        </div>
      </div>
    );
  }

  const now = new Date();

  return (
    <div>
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[1.75rem] font-bold sm:text-[2rem]">
            Welcome back, {user.name.split(" ")[0]}
          </h1>
          <p className="mt-1 text-muted">{dhakaDateLabel(now)}</p>
        </div>
        {user.role === "STUDENT" ? (
          <div className="flex flex-wrap gap-2">
            <ButtonLink href="/search">Find a tutor</ButtonLink>
            <ButtonLink href="/classes" variant="secondary">
              Group classes
            </ButtonLink>
          </div>
        ) : user.role === "ADMIN" ? (
          <ButtonLink href="/admin">Admin console</ButtonLink>
        ) : null}
      </header>

      {user.role === "STUDENT" ? <StudentDashboard user={user} now={now} /> : null}
      {user.role === "TUTOR" ? <TutorDashboard user={user} now={now} /> : null}

      {user.role === "ADMIN" ? (
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
          <Panel id="admin-heading" title="Administration">
            <p className="px-4 py-5 text-small text-muted sm:px-5">
              Tutor verification, payments, refunds, payouts and reports are
              managed in the{" "}
              <Link href="/admin" className="font-semibold text-ballpoint">
                admin console
              </Link>
              .
            </p>
          </Panel>
          <AccountCard user={user} />
        </div>
      ) : null}
    </div>
  );
}
