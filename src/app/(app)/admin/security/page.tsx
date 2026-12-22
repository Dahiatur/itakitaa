import type { Metadata } from "next";
import Link from "next/link";
import { getServerSession } from "next-auth";
import { notFound, redirect } from "next/navigation";
import { MoveToNewPhone, RegenerateRecoveryCodes, SignOutEverywhere } from "@/components/admin/security/SecurityActions";
import { AdminPageHeader } from "@/components/admin/shell/AdminPageHeader";
import { Badge } from "@/components/kit/Badge";
import { adminCan } from "@/lib/admin-permissions";
import { adminSessionEndsAt } from "@/lib/admin-session";
import { authOptions } from "@/lib/auth";
import { getCurrentUser } from "@/lib/current-user";
import { prisma } from "@/lib/db";
import { getTwoFactorStatus } from "@/server/services/admin-two-factor-service";

export const metadata: Metadata = { title: "Security", robots: { index: false } };
export const dynamic = "force-dynamic";

const dateTime = new Intl.DateTimeFormat("en-BD", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Dhaka" });

/** The signed-in admin's two-factor login, recovery codes and logins (D080). */
export default async function AdminSecurityPage(props: { searchParams: Promise<{ recovered?: string }> }) {
  const searchParams = await props.searchParams;
  const user = await getCurrentUser();
  if (!user) redirect("/login?callbackUrl=/admin/security");
  if (!adminCan(user, "overview.view")) notFound();

  const session = await getServerSession(authOptions);
  const endsAt = session ? adminSessionEndsAt({ authAt: session.authAt, adminVerifiedAt: session.adminVerifiedAt }) : null;
  const status = await getTwoFactorStatus(user.id);
  const admins = adminCan(user, "security.manage")
    ? await prisma.user.findMany({
        where: { role: "ADMIN" },
        select: { id: true, name: true, email: true, totpEnabledAt: true },
        orderBy: { createdAt: "asc" },
      })
    : [];

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Security"
        description="Your two-factor login, recovery codes and where you're signed in. Admin logins last 12 hours."
      />

      {searchParams.recovered === "1" ? (
        <div className="error-box">
          You logged in with a recovery code, so you have {status.recoveryCodesLeft} left. If your phone is lost, move to a
          new phone below and make new recovery codes.
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card space-y-3 p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold">Two-factor login</h2>
            {status.enabled ? <Badge tone="brand">On</Badge> : <Badge tone="warning">Off</Badge>}
          </div>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
            <dt className="text-muted">Turned on</dt>
            <dd>{status.enabledAt ? dateTime.format(status.enabledAt) : "Not yet"}</dd>
            <dt className="text-muted">Recovery codes left</dt>
            <dd className={status.recoveryCodesLeft <= 3 ? "font-semibold text-danger" : undefined}>
              {status.recoveryCodesLeft} of 10
            </dd>
            <dt className="text-muted">This login ends</dt>
            <dd>{endsAt ? `${dateTime.format(endsAt)} (Dhaka time)` : "Unknown"}</dd>
          </dl>
          <p className="text-xs leading-5 text-muted">
            Each login asks for a code from your authenticator app. You get an email whenever two-factor settings change.
          </p>
        </section>

        <section className="card space-y-5 p-5">
          <RegenerateRecoveryCodes />
          <div className="border-t border-rule pt-4">
            <MoveToNewPhone pending={status.phoneChangePending} />
          </div>
          <div className="border-t border-rule pt-4">
            <SignOutEverywhere />
          </div>
        </section>
      </div>

      {admins.length > 0 ? (
        <section className="card space-y-3 p-5">
          <h2 className="text-base font-bold">Admin accounts</h2>
          {admins.length < 2 ? (
            <p className="error-box">
              There is only one admin account. Add a backup admin so one lost phone can&apos;t lock the team out.
            </p>
          ) : null}
          <ul className="divide-y divide-rule text-sm">
            {admins.map((admin) => (
              <li key={admin.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <Link href={`/admin/users/${admin.id}`} className="min-w-0 font-semibold hover:underline">
                  {admin.name} <span className="font-normal text-muted">· {admin.email}</span>
                </Link>
                {admin.totpEnabledAt ? <Badge tone="brand">Two-factor on</Badge> : <Badge tone="warning">Not set up yet</Badge>}
              </li>
            ))}
          </ul>
          <p className="text-xs leading-5 text-muted">
            If another admin loses their phone and recovery codes, open their account and use Reset two-factor login.
          </p>
        </section>
      ) : null}
    </div>
  );
}
