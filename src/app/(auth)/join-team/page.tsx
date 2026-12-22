import Link from "next/link";
import type { Metadata } from "next";
import { AuthCard } from "@/components/auth/AuthCard";
import { JoinTeamForm } from "@/components/auth/JoinTeamForm";
import { ADMIN_ROLE_LABELS } from "@/lib/admin-roles";
import { TEAM_INVITES_OPEN } from "@/config/admin-team";
import { getInviteByToken } from "@/server/services/admin-team-service";

export const metadata: Metadata = {
  title: "Join the team",
  robots: { index: false },
};
export const dynamic = "force-dynamic";

const CLOSED_COPY = {
  EXPIRED: {
    title: "This invite has run out",
    subtitle: "Invite links work for 3 days. Ask the Owner who invited you to resend it.",
  },
  ACCEPTED: {
    title: "This invite was already used",
    subtitle: "Log in with the email it was sent to.",
  },
  REVOKED: {
    title: "This invite was cancelled",
    subtitle: "Ask the Owner who invited you for a new one.",
  },
} as const;

/** Where an invited teammate sets up their admin account (D082). */
export default async function JoinTeamPage(props: { searchParams: Promise<{ token?: string }> }) {
  const { token = "" } = await props.searchParams;
  const invite = await getInviteByToken(token);

  if (!invite) {
    return (
      <AuthCard
        title="We couldn't find that invite"
        subtitle="Check you opened the latest link from your email. Resending an invite makes older links stop working."
      >
        <Link href="/" className="btn-secondary w-full">
          Go to the home page
        </Link>
      </AuthCard>
    );
  }

  if (invite.state !== "PENDING") {
    const copy = CLOSED_COPY[invite.state];
    return (
      <AuthCard title={copy.title} subtitle={copy.subtitle}>
        <Link href="/login" className="btn-secondary w-full">
          Log in
        </Link>
      </AuthCard>
    );
  }

  if (!TEAM_INVITES_OPEN) {
    return (
      <AuthCard
        title="Team invites aren't open yet"
        subtitle="Your invite is saved. Try the link again once the team tells you sign-in codes are ready."
      >
        <Link href="/" className="btn-secondary w-full">
          Go to the home page
        </Link>
      </AuthCard>
    );
  }

  return (
    <JoinTeamForm
      token={token}
      email={invite.email}
      roleLabel={ADMIN_ROLE_LABELS[invite.role]}
      inviterName={invite.inviterName}
    />
  );
}
