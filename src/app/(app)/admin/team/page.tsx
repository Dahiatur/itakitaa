import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { AdminPageHeader } from "@/components/admin/shell/AdminPageHeader";
import { AdminReasonAction } from "@/components/admin/AdminReasonAction";
import { AdminInviteForm } from "@/components/admin/team/AdminInviteForm";
import { AdminInviteActions } from "@/components/admin/team/AdminInviteActions";
import { AdminRoleChange } from "@/components/admin/team/AdminRoleChange";
import { Badge } from "@/components/kit/Badge";
import { ADMIN_ROLES, ADMIN_ROLE_LABELS, adminCan } from "@/lib/admin-permissions";
import { getCurrentUser } from "@/lib/current-user";
import { ADMIN_INVITE_DAYS, TEAM_INVITES_OPEN } from "@/config/admin-team";
import { listTeam } from "@/server/services/admin-team-service";

export const metadata: Metadata = {
  title: "Team",
  robots: { index: false },
};
export const dynamic = "force-dynamic";

const dateOnly = new Intl.DateTimeFormat("en-BD", { dateStyle: "medium", timeZone: "Asia/Dhaka" });

const ROLE_SUMMARY: Record<(typeof ADMIN_ROLES)[number], string> = {
  OWNER: "Everything, including settings, design, the audit log and this page.",
  OPERATIONS: "Bookings, group classes, confirming payments and referrals.",
  FINANCE: "Confirming payments, refunds, payouts and referrals.",
  SUPPORT: "Tutor approvals, accounts, disputes and every safety queue.",
};

export default async function AdminTeamPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?callbackUrl=/admin/team");
  if (!adminCan(user, "team.manage")) notFound();

  const now = new Date();
  const { members, invites } = await listTeam({ now });
  const owners = members.filter((m) => m.adminRole === "OWNER").length;

  return (
    <div className="mx-auto max-w-5xl">
      <AdminPageHeader
        title="Team"
        description="Who can open the admin panel, and what each person may do. Changes apply from their next click."
      />

      <section className="card mt-5 p-4 sm:p-5" aria-labelledby="invite-heading">
        <h2 id="invite-heading" className="font-display text-lg font-bold">
          Invite a teammate
        </h2>
        <p className="mt-1 text-sm leading-6 text-muted">
          They get a one-time link that runs out after {ADMIN_INVITE_DAYS} days. Use a work email
          that has no student or tutor account.
        </p>
        <AdminInviteForm open={TEAM_INVITES_OPEN} roles={ADMIN_ROLES.map((role) => ({ role, label: ADMIN_ROLE_LABELS[role], summary: ROLE_SUMMARY[role] }))} />
      </section>

      <section className="mt-6" aria-labelledby="members-heading">
        <h2 id="members-heading" className="font-display text-lg font-bold">
          Admins <span className="text-muted">· {members.length}</span>
        </h2>
        <ul className="mt-3 divide-y divide-rule overflow-hidden rounded-card border border-rule bg-paper">
          {members.map((member) => {
            const self = member.id === user.id;
            const lastOwner = member.adminRole === "OWNER" && owners <= 1;
            return (
              <li key={member.id} className="px-4 py-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold">
                      {member.name}
                      {self ? <span className="font-normal text-muted"> (you)</span> : null}
                    </p>
                    <p className="break-all text-sm text-muted">{member.email}</p>
                    <p className="mt-0.5 text-xs text-muted">Joined {dateOnly.format(member.createdAt)}</p>
                  </div>
                  <Badge tone={member.adminRole === "OWNER" ? "brand" : "neutral"}>
                    {member.adminRole ? ADMIN_ROLE_LABELS[member.adminRole] : "No role"}
                  </Badge>
                </div>
                {self ? (
                  <p className="mt-2 text-xs text-muted">You can&apos;t change your own access. Another Owner can.</p>
                ) : (
                  <div className="mt-3 grid gap-3 border-t border-rule pt-3 sm:grid-cols-2">
                    <AdminRoleChange
                      userId={member.id}
                      name={member.name}
                      current={member.adminRole}
                      roles={ADMIN_ROLES.map((role) => ({ role, label: ADMIN_ROLE_LABELS[role] }))}
                      lockedOwner={lastOwner}
                    />
                    {lastOwner ? (
                      <p className="text-xs text-muted">The team needs at least one Owner.</p>
                    ) : (
                      <AdminReasonAction
                        title="Remove admin access"
                        description="Signs them out everywhere. Their account stays as a plain account, and their past actions stay in the audit log."
                        url={`/api/admin/team/members/${member.id}/remove`}
                        buttonLabel="Remove"
                        placeholder="Why is this person leaving the team?"
                        tone="danger"
                      />
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <section className="mt-6" aria-labelledby="invites-heading">
        <h2 id="invites-heading" className="font-display text-lg font-bold">
          Invites waiting <span className="text-muted">· {invites.filter((i) => i.state === "PENDING").length}</span>
        </h2>
        {invites.length === 0 ? (
          <p className="mt-2 text-sm text-muted">No invites waiting.</p>
        ) : (
          <ul className="mt-3 divide-y divide-rule overflow-hidden rounded-card border border-rule bg-paper">
            {invites.map((invite) => (
              <li key={invite.id} className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <p className="break-all font-semibold">{invite.email}</p>
                  <p className="mt-0.5 text-sm text-muted">
                    {ADMIN_ROLE_LABELS[invite.adminRole]}
                    {invite.inviterName ? ` · invited by ${invite.inviterName}` : ""}
                  </p>
                  <p className="mt-0.5 text-xs text-muted">
                    {invite.state === "EXPIRED"
                      ? `Link ran out ${dateOnly.format(invite.expiresAt)}`
                      : `Sent ${dateOnly.format(invite.lastSentAt)} · works until ${dateOnly.format(invite.expiresAt)}`}
                  </p>
                </div>
                <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end">
                  {invite.state === "EXPIRED" ? <Badge tone="warning">Expired</Badge> : <Badge tone="highlight">Waiting</Badge>}
                  <AdminInviteActions inviteId={invite.id} email={invite.email} canResend={TEAM_INVITES_OPEN} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
