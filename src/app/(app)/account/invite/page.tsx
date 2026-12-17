import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { Badge } from "@/components/kit";
import { AddReferralCodeForm } from "@/components/referrals/AddReferralCodeForm";
import { InviteShare } from "@/components/referrals/InviteShare";
import {
  LATE_CODE_DAYS,
  REWARD_VALID_DAYS,
  WELCOME_VALID_DAYS,
} from "@/config/referrals";
import { getCurrentUser } from "@/lib/current-user";
import { getAppUrl } from "@/lib/env";
import {
  getReferralSummary,
  type FriendStatus,
} from "@/server/services/referral-service";

export const metadata: Metadata = { title: "Invite friends", robots: { index: false } };
export const dynamic = "force-dynamic";

const dateOnly = new Intl.DateTimeFormat("en-BD", { dateStyle: "medium", timeZone: "Asia/Dhaka" });

const FRIEND_STATUS: Record<FriendStatus, { label: string; tone: "neutral" | "brand" | "highlight" | "warning" }> = {
  SIGNED_UP: { label: "Joined, no session yet", tone: "neutral" },
  REWARD_READY: { label: "Reward ready", tone: "highlight" },
  REWARD_USED: { label: "Reward used", tone: "brand" },
  CHECKING: { label: "We're checking", tone: "warning" },
  NO_REWARD: { label: "No reward", tone: "neutral" },
};

const WELCOME_STATUS = {
  READY: "Comes off your next booking automatically.",
  IN_USE: "On a booking you've made. If that session falls through with a full refund, you get it back.",
  USED: "Used on your first session.",
  EXPIRED: "This discount has expired.",
  VOID: "This discount was cancelled by our team.",
} as const;

export default async function InvitePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?callbackUrl=/account/invite");
  if (user.role !== "STUDENT") redirect("/dashboard");

  const summary = await getReferralSummary(user.id);
  const link = `${getAppUrl()}/register?ref=${encodeURIComponent(summary.code)}`;
  const message = `I've been using itakitaa for tutoring from university students who've already passed the course. Sign up with my code ${summary.code} and get ৳${summary.friendDiscount} off your first session: ${link}`;

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <header>
        <h1 className="text-[1.75rem] font-bold sm:text-[2.25rem]">Invite friends</h1>
        <p className="mt-1 text-muted">
          {summary.programmeOn
            ? `Your friend gets ৳${summary.friendDiscount} off their first session. Once they've had it, you get ৳${summary.referrerReward} off your next one.`
            : "Invites are paused right now. Rewards you've already earned still work."}
        </p>
      </header>

      {summary.programmeOn ? (
        <section className="card p-5 sm:p-6">
          <h2 className="text-base font-bold">Your invite code</h2>
          <div className="mt-3">
            <InviteShare code={summary.code} link={link} message={message} />
          </div>
        </section>
      ) : null}

      {summary.rewardsReady > 0 ? (
        <div className="success-box">
          You have {summary.rewardsReady === 1 ? "a reward" : `${summary.rewardsReady} rewards`} worth ৳
          {summary.rewardsReadyAmount}. One comes off each booking you make, automatically.
        </div>
      ) : null}

      {summary.welcome ? (
        <section className="card p-5 sm:p-6">
          <h2 className="text-base font-bold">Your welcome discount: ৳{summary.welcome.amount}</h2>
          <p className="mt-1 text-sm leading-6 text-muted">
            {WELCOME_STATUS[summary.welcome.status]}
            {summary.welcome.status === "READY"
              ? ` Use it by ${dateOnly.format(summary.welcome.expiresAt)}.`
              : ""}
          </p>
        </section>
      ) : summary.canAddCode ? (
        <section className="card p-5 sm:p-6">
          <h2 className="text-base font-bold">Did a friend invite you?</h2>
          <p className="mt-1 mb-3 text-sm leading-6 text-muted">
            Add their code within {LATE_CODE_DAYS} days of joining, before your first paid session.
          </p>
          <AddReferralCodeForm />
        </section>
      ) : null}

      <section className="card p-5 sm:p-6">
        <h2 className="text-base font-bold">Friends you&apos;ve invited</h2>
        {summary.friends.length === 0 ? (
          <p className="mt-2 text-sm text-muted">Nobody yet. Friends who join with your code show up here.</p>
        ) : (
          <ul className="mt-3 divide-y divide-rule">
            {summary.friends.map((friend, index) => (
              <li key={index} className="flex items-center justify-between gap-3 py-2.5">
                <span>
                  <span className="font-semibold">{friend.firstName}</span>
                  <span className="block text-xs text-muted">Joined {dateOnly.format(friend.joinedAt)}</span>
                </span>
                <Badge tone={FRIEND_STATUS[friend.status].tone}>
                  {FRIEND_STATUS[friend.status].label}
                  {friend.status === "REWARD_READY" ? ` · ৳${friend.amount}` : ""}
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card p-5 text-sm leading-6 sm:p-6">
        <h2 className="text-base font-bold">How it works</h2>
        <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-muted">
          <li>Your friend signs up with your code or link. Codes are for new student accounts.</li>
          <li>Their discount comes off their first booking. It lasts {WELCOME_VALID_DAYS} days.</li>
          <li>
            When they&apos;ve paid for and finished that session, your reward is ready. It comes off your next
            booking and lasts {REWARD_VALID_DAYS} days.
          </li>
          <li>One discount per booking. Discounts never take more than half off a session, and tutors are always paid in full.</li>
          <li>
            Inviting yourself or using several accounts cancels the reward. We check rewards where the payments look
            linked before releasing them.
          </li>
        </ol>
      </section>
    </div>
  );
}
