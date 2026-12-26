import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { AdminNotes } from "@/components/admin/AdminNotes";
import { AdminReasonAction } from "@/components/admin/AdminReasonAction";
import { AdminTutorActions } from "@/components/admin/AdminTutorActions";
import { AdminTutorEditReview } from "@/components/admin/AdminTutorEditReview";
import { AskForChanges, CancelChangeRequest } from "@/components/admin/AskForChanges";
import { AdminPageHeader } from "@/components/admin/shell/AdminPageHeader";
import { Badge } from "@/components/kit/Badge";
import { TutorProfileSummary } from "@/components/tutor/TutorProfileSummary";
import { isUniversityEmail } from "@/config/universities";
import { strikeTypeLabels, type StrikeTypeValue } from "@/config/reviews";
import { adminCan } from "@/lib/admin-permissions";
import { getCurrentUser } from "@/lib/current-user";
import { BIO_PHONE_MESSAGE, getTutorApprovalBlockers } from "@/lib/tutor-rules";
import { containsPhoneNumber } from "@/lib/flags";
import { checksForChanges, diffTutorProfile } from "@/lib/tutor-edit";
import { changeSection, unchangedSections } from "@/lib/tutor-changes";
import { getMediaUrl } from "@/server/storage";
import { getTutorRecord, listAdminNotes } from "@/server/services/people-queries";
import { getTutorProfileById, readinessFromProfile } from "@/server/services/tutor-service";
import {
  coursesInUseOnRemoval,
  getLatestTutorEdit,
  liveProfileInput,
} from "@/server/services/tutor-edit-service";
import { getPayoutAccount } from "@/server/services/payout-account-service";
import { formatBkashNumber } from "@/lib/payouts";
import { getOpenChangeRequest } from "@/server/services/tutor-change-service";

export const metadata: Metadata = {
  title: "Tutor",
  robots: { index: false },
};
export const dynamic = "force-dynamic";

const dateTime = new Intl.DateTimeFormat("en-BD", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});
const dateOnly = new Intl.DateTimeFormat("en-BD", { dateStyle: "medium", timeZone: "Asia/Dhaka" });

const STATUS: Record<string, { label: string; tone: "neutral" | "brand" | "highlight" | "warning" }> = {
  PENDING_REVIEW: { label: "Waiting for review", tone: "highlight" },
  APPROVED: { label: "Live", tone: "brand" },
  REJECTED: { label: "Changes asked", tone: "neutral" },
  DRAFT: { label: "Draft", tone: "neutral" },
  SUSPENDED: { label: "Paused", tone: "warning" },
};

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function clock(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const suffix = h >= 12 ? "pm" : "am";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return m === 0 ? `${h12}${suffix}` : `${h12}:${String(m).padStart(2, "0")}${suffix}`;
}

function taka(n: number): string {
  return `৳${n.toLocaleString("en-US")}`;
}

export default async function AdminTutorDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ask?: string; sent?: string }>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const user = await getCurrentUser();
  if (!user) redirect(`/login?callbackUrl=/admin/tutors/${id}`);
  if (!adminCan(user, "tutors.review")) notFound();

  const profile = await getTutorProfileById(id);
  if (!profile) notFound();
  const [record, notes, payoutAccount] = await Promise.all([
    getTutorRecord(id),
    listAdminNotes(profile.userId),
    getPayoutAccount(id),
  ]);
  if (!record) notFound();

  const latest = profile.status === "APPROVED" ? await getLatestTutorEdit(id) : null;
  const pending = latest?.status === "PENDING" && latest.proposed ? latest : null;
  const changes = pending?.proposed ? diffTutorProfile(liveProfileInput(profile), pending.proposed) : [];
  const inUse = pending?.proposed ? await coursesInUseOnRemoval(id, pending.proposed) : [];

  const canAsk = (profile.status === "APPROVED" && !pending) || profile.status === "PENDING_REVIEW";
  const request = await getOpenChangeRequest(id);
  const unchanged = request && pending ? unchangedSections(request.items, changes.map((c) => c.field)) : [];

  const blockers = getTutorApprovalBlockers(readinessFromProfile(profile));
  const status = STATUS[profile.status] ?? { label: profile.status, tone: "neutral" as const };

  const availabilityByDay = DAYS.map((day, index) => ({
    day,
    slots: record.availability.filter((w) => w.dayOfWeek === index),
  })).filter((d) => d.slots.length > 0);

  return (
    <div>
      <AdminPageHeader
        eyebrow="Tutor"
        title={profile.user.name}
        description={
          <>
            <Badge tone={status.tone}>{status.label}</Badge>{" "}
            <span>Joined {dateOnly.format(profile.user.createdAt)}</span>
          </>
        }
        actions={
          <>
            {canAsk || pending ? (
              // With a change waiting, the answer belongs under that change.
              <Link
                href={pending ? "#edit-heading" : `/admin/tutors/${id}?ask=1#ask`}
                className="btn-primary min-h-10 px-3 py-2 text-sm"
              >
                Ask for changes
              </Link>
            ) : null}
            <Link href={`/admin/users/${profile.userId}`} className="btn-secondary min-h-10 px-3 py-2 text-sm">
              Account and timeline
            </Link>
            {profile.status === "APPROVED" ? (
              <Link href={`/tutors/${profile.slug}`} className="btn-secondary min-h-10 px-3 py-2 text-sm">
                Public profile
              </Link>
            ) : null}
            <Link href="/admin/tutors" className="btn-secondary min-h-10 px-3 py-2 text-sm">
              All tutors
            </Link>
          </>
        }
      />

      {record.user.fraudWatchAt ? (
        <p role="note" className="mt-5 rounded-xl bg-margin-soft px-4 py-3 text-sm text-margin-text">
          <strong>On fraud watch</strong> since {dateTime.format(record.user.fraudWatchAt)}: {record.user.fraudWatchReason}
        </p>
      ) : null}

      {query.sent ? (
        <p className="success-box mt-5" role="status">
          Sent. The tutor can see it on their profile page.
        </p>
      ) : null}

      {canAsk && query.ask ? (
        <AskForChanges
          key={request?.id ?? "new"}
          tutorId={id}
          live={profile.status === "APPROVED"}
          previous={request?.items ?? []}
          previousMessage={request?.message ?? null}
        />
      ) : null}

      {request && !(canAsk && query.ask) && profile.status === "APPROVED" ? (
        <section className="card mt-6 p-5" aria-labelledby="asked-heading">
          <h2 id="asked-heading" className="text-lg font-bold">
            {pending ? "You asked for" : "Waiting on the tutor"}
          </h2>
          <p className="mt-1 text-sm text-muted">
            Asked {dateTime.format(request.createdAt)}.
            {pending ? " Compare with what they sent below." : ""}
          </p>
          <ul className="mt-3 space-y-2 text-sm">
            {request.items.map((item) => (
              <li key={item.section}>
                <span className="font-semibold">{changeSection(item.section).label}</span>
                {unchanged.includes(item.section) ? <Badge tone="warning" className="ml-2">Not changed</Badge> : null}
                <span className="block text-muted">{item.note}</span>
              </li>
            ))}
          </ul>
          {request.message ? <p className="mt-2 text-sm text-muted">{request.message}</p> : null}
          {pending ? null : (
            <div className="mt-4 flex flex-wrap gap-2">
              <CancelChangeRequest tutorId={id} />
            </div>
          )}
        </section>
      ) : null}

      {containsPhoneNumber(pending?.proposed?.bio ?? profile.bio) ? (
        <div className="error-box mt-6">{BIO_PHONE_MESSAGE}</div>
      ) : null}

      {pending?.proposed ? (
        <AdminTutorEditReview
          key={pending.id}
          editId={pending.id}
          sentAt={dateTime.format(pending.createdAt)}
          changes={changes.map((change) => {
            const media = change.field === "photoKey" ? "image" : change.field === "demoVideoKey" ? "video" : null;
            return {
              field: change.field,
              label: change.label,
              media,
              before: media ? getMediaUrl(change.before) : change.before,
              after: media ? getMediaUrl(change.after) : change.after,
            };
          })}
          checks={checksForChanges(changes)}
          coursesInUse={inUse}
        />
      ) : null}

      <div className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-4">
          <TutorProfileSummary
            name={profile.user.name}
            email={profile.user.email}
            university={profile.user.university}
            department={profile.user.department}
            year={profile.user.year}
            gender={profile.user.gender}
            photoUrl={getMediaUrl(profile.user.avatarKey)}
            bio={profile.bio}
            hourlyRate={profile.hourlyRate}
            courses={profile.courses.map((course) => ({
              courseName: course.courseName,
              universityCode: course.universityCode,
            }))}
            videoUrl={getMediaUrl(profile.demoVideoKey)}
            meetLink={profile.meetLink}
            emailVerified={Boolean(profile.user.emailVerifiedAt)}
            showMeetLink
          />

          <section className="card p-5" aria-labelledby="record-heading">
            <h2 id="record-heading" className="text-base font-bold">
              Teaching record
            </h2>
            <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-4">
              <Stat label="Sessions taught" value={String(record.sessionsCompleted)} />
              <Stat label="Booked ahead" value={String(record.upcomingSessions)} />
              <Stat label="Cancelled" value={String(record.sessionsCancelled)} />
              <Stat label="No-shows" value={String(record.noShowCount)} warn={record.noShowCount > 0} />
              <Stat
                label="Rating"
                value={record.ratingCount > 0 ? `${record.ratingAvg.toFixed(1)} ★ (${record.ratingCount})` : "No reviews"}
              />
              <Stat label="Paid out" value={taka(record.earnings.paid)} />
              <Stat label="Waiting to pay" value={taka(record.earnings.waiting)} />
              <Stat label="On hold" value={taka(record.earnings.onHold)} warn={record.earnings.onHold > 0} />
            </dl>
          </section>

          <section className="card p-5" aria-labelledby="payout-number-heading">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="payout-number-heading" className="text-base font-bold">
                bKash payout number
              </h2>
              {adminCan(user, "finance.view") ? (
                <a
                  href={`/api/admin/tutors/${id}/statement`}
                  className="btn-secondary min-h-9 px-3 py-1.5 text-sm"
                >
                  Download statement
                </a>
              ) : null}
            </div>
            {payoutAccount.number && payoutAccount.confirmedAt ? (
              <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                <Stat label="Number" value={formatBkashNumber(payoutAccount.number)} />
                <Stat label="Name on bKash" value={payoutAccount.accountName ?? "Not given"} />
                <Stat label="Confirmed by email" value={dateOnly.format(payoutAccount.confirmedAt)} />
                <Stat
                  label="Name checked on a send"
                  value={payoutAccount.checkedAt ? dateOnly.format(payoutAccount.checkedAt) : "Not yet"}
                  warn={!payoutAccount.checkedAt}
                />
              </dl>
            ) : (
              <p className="mt-2 text-sm text-muted">Not added yet. Payouts wait until the tutor confirms one.</p>
            )}
            {payoutAccount.holdEndsAt ? (
              <p className="mt-2 text-sm text-margin-text">
                Changed recently: payouts held until {dateTime.format(payoutAccount.holdEndsAt)}.
              </p>
            ) : null}
            {payoutAccount.pending ? (
              <p className="mt-2 text-xs text-muted">
                Waiting for the tutor to confirm {payoutAccount.pending.maskedNumber} from their email.
              </p>
            ) : null}
            {payoutAccount.history.length > 0 ? (
              <details className="mt-3 text-xs">
                <summary className="cursor-pointer font-semibold text-ballpoint">
                  Change history ({payoutAccount.history.length})
                </summary>
                <ul className="mt-2 space-y-1.5 text-muted">
                  {payoutAccount.history.map((row) => (
                    <li key={row.id}>
                      {dateTime.format(row.confirmedAt)}: {row.oldNumber ? `${formatBkashNumber(row.oldNumber)} → ` : ""}
                      {formatBkashNumber(row.newNumber)} ({row.accountName})
                      {row.userAgent ? <span className="block truncate">Device: {row.userAgent}</span> : null}
                    </li>
                  ))}
                </ul>
              </details>
            ) : null}
          </section>

          <section className="card p-5" aria-labelledby="availability-heading">
            <h2 id="availability-heading" className="text-base font-bold">
              Weekly availability
            </h2>
            {availabilityByDay.length === 0 ? (
              <p className="mt-2 text-sm text-muted">No times set yet.</p>
            ) : (
              <ul className="mt-3 grid gap-1.5 text-sm sm:grid-cols-2">
                {availabilityByDay.map((d) => (
                  <li key={d.day} className="flex gap-3">
                    <span className="w-10 font-semibold">{d.day}</span>
                    <span className="text-muted">
                      {d.slots.map((s) => `${clock(s.startMinute)}–${clock(s.endMinute)}`).join(", ")}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card p-5" aria-labelledby="reviews-heading">
            <h2 id="reviews-heading" className="text-base font-bold">
              Latest reviews
            </h2>
            {record.reviews.length === 0 ? (
              <p className="mt-2 text-sm text-muted">No reviews yet.</p>
            ) : (
              <ul className="mt-3 space-y-2 text-sm">
                {record.reviews.map((r) => (
                  <li key={r.id} className="rounded-xl border border-rule px-3 py-2">
                    <p className="font-semibold">
                      {r.rating} / 5 · {r.student.name}
                      {r.isHidden ? <span className="font-normal text-muted"> · hidden</span> : null}
                    </p>
                    {r.comment ? <p className="mt-0.5 line-clamp-3 text-muted">{r.comment}</p> : null}
                    <p className="text-xs text-muted">{dateOnly.format(r.createdAt)}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card p-5" aria-labelledby="safety-heading">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="safety-heading" className="text-base font-bold">
                Strikes and chat flags
              </h2>
              <Link href={`/admin/safety/${profile.userId}`} className="text-sm font-semibold text-ballpoint hover:underline">
                Safety case
              </Link>
            </div>
            {record.user.strikes.length === 0 && record.user.flags.length === 0 ? (
              <p className="mt-2 text-sm text-muted">No active strikes and no flagged messages.</p>
            ) : (
              <ul className="mt-3 space-y-2 text-sm">
                {record.user.strikes.map((s) => (
                  <li key={s.id} className="rounded-xl border border-margin/30 bg-margin-soft/40 px-3 py-2">
                    <p className="font-semibold">Strike: {strikeTypeLabels[s.type as StrikeTypeValue] ?? s.type}</p>
                    <p className="text-muted">{s.reason}</p>
                    <p className="text-xs text-muted">{dateOnly.format(s.createdAt)}</p>
                  </li>
                ))}
                {record.user.flags.map((f) => (
                  <li key={f.id} className="rounded-xl border border-rule px-3 py-2">
                    <p className="font-semibold">
                      Flagged message: {f.type.replaceAll("_", " ").toLowerCase()}{" "}
                      <span className="font-normal text-muted">· {f.status.toLowerCase()}</span>
                    </p>
                    {f.matchedText ? <p className="font-mono text-xs text-muted">{f.matchedText}</p> : null}
                    <p className="text-xs text-muted">
                      {dateOnly.format(f.createdAt)}
                      {f.bookingId ? (
                        <>
                          {" · "}
                          <Link href={`/admin/bookings/${f.bookingId}#chat`} className="text-ballpoint hover:underline">
                            chat
                          </Link>
                        </>
                      ) : null}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div className="space-y-4">
          <div className="card p-5 text-sm">
            <h2 className="text-base font-bold">Automatic checks</h2>
            <ul className="mt-3 space-y-2">
              <CheckRow ok={Boolean(profile.user.avatarKey)} label="Photo" />
              <CheckRow ok={profile.bio.trim().length >= 60} label="Bio" />
              <CheckRow ok={profile.courses.length >= 1} label="At least one course" />
              <CheckRow ok={Boolean(profile.demoVideoKey)} label="Demo video" />
              <CheckRow ok={Boolean(profile.meetLink)} label="Meet link" />
              <CheckRow ok={profile.hourlyRate >= 150 && profile.hourlyRate <= 350} label="Rate in range" />
              <CheckRow ok={Boolean(profile.user.emailVerifiedAt)} label="Email verified" />
              <CheckRow
                ok={Boolean(profile.user.emailVerifiedAt) && isUniversityEmail(profile.user.email)}
                label="University email"
              />
            </ul>
          </div>

          {profile.status === "PENDING_REVIEW" ? (
            <AdminTutorActions tutorId={profile.id} version={profile.updatedAt.toISOString()} canApprove={blockers.length === 0} blockers={blockers} />
          ) : null}

          {profile.status === "APPROVED" ? (
            <div className="card p-5">
              {profile.approvedAt ? (
                <p className="mb-3 text-sm text-muted">Live since {dateOnly.format(profile.approvedAt)}.</p>
              ) : null}
              <AdminReasonAction
                title="Pause this tutor"
                description="Hides the profile from search and stops new bookings. Booked sessions stay; decide each one. The tutor gets an email with your reason."
                url={`/api/admin/tutors/${profile.id}/suspend`}
                buttonLabel="Pause profile"
                placeholder="Two no-shows this month while we look into the reports."
                tone="danger"
              />
            </div>
          ) : null}

          {profile.status === "SUSPENDED" ? (
            <div className="card p-5">
              {profile.rejectionReason ? (
                <p className="mb-3 rounded-xl bg-margin-soft px-3 py-2 text-sm text-margin-text">
                  <strong>Paused:</strong> {profile.rejectionReason}
                </p>
              ) : null}
              <AdminReasonAction
                title="Reinstate"
                description="Puts the profile back in search and opens bookings again. The tutor gets an email."
                url={`/api/admin/tutors/${profile.id}/reinstate`}
                buttonLabel="Reinstate"
                placeholder="Spoke to him, the no-shows were a family emergency."
              />
            </div>
          ) : null}

          {profile.status === "REJECTED" ? (
            <div className="card p-5 text-sm leading-6 text-muted">
              <h2 className="text-base font-bold text-ink">Changes asked</h2>
              {profile.rejectionReason ? (
                <p className="mt-2 whitespace-pre-line rounded-xl border border-rule bg-panel px-3 py-2 text-ink">{profile.rejectionReason}</p>
              ) : null}
              <p className="mt-2">The profile comes back to the queue when the tutor submits again.</p>
            </div>
          ) : null}

          {profile.status === "DRAFT" ? (
            <div className="card p-5 text-sm leading-6 text-muted">
              <h2 className="text-base font-bold text-ink">Still a draft</h2>
              <p className="mt-2">The tutor hasn&apos;t submitted this profile yet.</p>
            </div>
          ) : null}

          <AdminNotes
            userId={profile.userId}
            notes={notes.map((n) => ({
              id: n.id,
              body: n.body,
              createdAtIso: n.createdAt.toISOString(),
              authorName: n.author?.name ?? null,
            }))}
          />
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <div>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className={warn ? "font-semibold text-margin-text" : "font-semibold"}>{value}</dd>
    </div>
  );
}

function CheckRow({ ok, label }: { ok: boolean; label: string }) {
  return (
    <li className="flex items-center justify-between gap-3">
      <span>{label}</span>
      <Badge tone={ok ? "brand" : "warning"}>{ok ? "Ready" : "Missing"}</Badge>
    </li>
  );
}
