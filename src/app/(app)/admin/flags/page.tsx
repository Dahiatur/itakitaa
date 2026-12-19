import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { AdminFlagActions } from "@/components/admin/AdminFlagActions";
import { adminCan } from "@/lib/admin-permissions";
import { getCurrentUser } from "@/lib/current-user";
import {
  FLAG_TYPE_LABEL,
  REPEAT_FLAG_WINDOW_DAYS,
  isRepeatFlagSender,
} from "@/lib/flags";
import {
  countRecentFlagsBySender,
  isFlagItemHeld,
  listOpenFlags,
  listRecentImageMaterials,
  listRecentResolvedFlags,
} from "@/server/services/chat-queries";

export const metadata: Metadata = {
  title: "Flagged messages",
  robots: { index: false },
};
export const dynamic = "force-dynamic";

const dateTime = new Intl.DateTimeFormat("en-BD", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

const flagLabel: Record<string, string> = Object.fromEntries(
  Object.entries(FLAG_TYPE_LABEL).map(([type, label]) => [
    type,
    label.charAt(0).toUpperCase() + label.slice(1),
  ]),
);

const statusStyle: Record<string, string> = {
  OPEN: "bg-accent-soft text-accent",
  RESOLVED: "bg-brand-soft text-brand-dark",
  DISMISSED: "bg-cream text-muted",
};

export default async function AdminFlagsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?callbackUrl=/admin/flags");
  if (!adminCan(user, "safety.manage")) notFound();

  const [openFlags, recentFlags, recentImages] = await Promise.all([
    listOpenFlags(),
    listRecentResolvedFlags(),
    listRecentImageMaterials(),
  ]);
  const senderFlagCounts = await countRecentFlagsBySender(
    openFlags.map((flag) => flag.sender.id),
  );
  const repeatCount = (senderId: string) => senderFlagCounts.get(senderId) ?? 0;
  const repeatSenders = new Set(
    openFlags
      .filter((flag) => isRepeatFlagSender(repeatCount(flag.sender.id)))
      .map((flag) => flag.sender.id),
  );

  return (
    <div className="mx-auto max-w-4xl">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="pill bg-brand-soft text-brand-dark">Admin</span>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight">
            Flagged messages
          </h1>
          <p className="mt-1 text-sm leading-6 text-muted">
            Users are never warned or told when they are flagged. Messages and
            files with phone numbers, emails or outside links are held from the
            other person until you deliver them here.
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
          <div>
            <h2 className="text-lg font-bold">Open flags</h2>
            {repeatSenders.size > 0 ? (
              <p className="mt-1 text-sm text-danger">
                {repeatSenders.size} sender{repeatSenders.size === 1 ? " has" : "s have"}{" "}
                3 or more flagged messages in the last {REPEAT_FLAG_WINDOW_DAYS} days. Check
                them first.
              </p>
            ) : null}
          </div>
          <span className="pill bg-cream text-muted">
            {openFlags.length} flag{openFlags.length === 1 ? "" : "s"}
          </span>
        </div>

        {openFlags.length === 0 ? (
          <div className="card mt-3 p-6 text-sm leading-6 text-muted">
            Nothing is flagged right now. New phone-number, bKash, and WhatsApp
            matches appear here in the order they arrive.
          </div>
        ) : (
          <ul className="mt-3 space-y-3">
            {openFlags.map((flag) => (
              <li key={flag.id} className="card p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap gap-1.5">
                      <span className="pill bg-danger-soft text-danger">
                        {flagLabel[flag.type] ?? flag.type}
                      </span>
                      {isFlagItemHeld(flag) ? (
                        <span className="pill bg-ink text-paper">
                          Held from the other person
                        </span>
                      ) : null}
                      {repeatSenders.has(flag.sender.id) ? (
                        <span className="pill bg-danger text-paper">
                          Repeat: {repeatCount(flag.sender.id)} flagged messages in{" "}
                          {REPEAT_FLAG_WINDOW_DAYS} days
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-2 text-sm font-semibold">
                      <Link
                        href={`/admin/users/${flag.sender.id}`}
                        className="underline-offset-2 hover:underline"
                      >
                        {flag.sender.name}
                      </Link>{" "}
                      <span className="font-normal text-muted">
                        ({flag.sender.role.toLowerCase()}) ·{" "}
                        {flag.sender.email}
                      </span>
                    </p>
                  </div>
                  <span className="pill bg-cream text-muted">
                    {flag.booking?.code ?? "No booking"}
                  </span>
                </div>

                {flag.message ? (
                  <div className="mt-3 rounded-xl border border-line bg-cream/60 px-3 py-2.5">
                    <p className="max-h-28 overflow-hidden whitespace-pre-wrap wrap-break-word text-sm leading-6">
                      {flag.message.content}
                    </p>
                    <p className="mt-2 text-xs text-muted">
                      Sent {dateTime.format(flag.message.createdAt)} (Dhaka)
                    </p>
                  </div>
                ) : flag.material && flag.booking ? (
                  <div className="mt-3 rounded-xl border border-line bg-cream/60 px-3 py-2.5 text-sm">
                    Found in a class file:{" "}
                    <a
                      href={`/api/bookings/${flag.booking.id}/materials/${flag.material.id}`}
                      className="font-semibold text-brand hover:text-brand-dark"
                    >
                      {flag.material.fileName}
                    </a>
                    <p className="mt-1 text-xs text-muted">
                      Shared {dateTime.format(flag.material.createdAt)} (Dhaka)
                    </p>
                  </div>
                ) : null}

                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                  <span>
                    Matched:{" "}
                    <code className="break-all rounded-sm bg-danger-soft px-1.5 py-0.5 font-mono text-danger">
                      {flag.matchedText ?? flag.type.toLowerCase()}
                    </code>
                  </span>
                  <span>Flagged {dateTime.format(flag.createdAt)}</span>
                </div>

                <div className="mt-3 flex justify-end">
                  {flag.booking ? (
                    <Link
                      href={`/admin/bookings/${flag.booking.id}#chat`}
                      className="btn-primary min-h-9 px-3 py-1.5 text-sm"
                    >
                      Open transcript
                    </Link>
                  ) : null}
                </div>

                <AdminFlagActions
                  flagId={flag.id}
                  heldItem={
                    isFlagItemHeld(flag)
                      ? flag.message
                        ? "message"
                        : "file"
                      : undefined
                  }
                />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-8">
        <h2 className="text-lg font-bold">Images shared by tutors</h2>
        <p className="mt-1 text-sm leading-6 text-muted">
          Text inside images can&apos;t be scanned. Glance through new ones for
          numbers or QR codes.
        </p>
        {recentImages.length === 0 ? (
          <p className="card mt-3 p-4 text-sm text-muted">No images yet.</p>
        ) : (
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {recentImages.map((image) => (
              <li
                key={image.id}
                className="rounded-xl border border-line bg-paper px-4 py-3 text-sm"
              >
                <a
                  href={`/api/bookings/${image.bookingId}/materials/${image.id}`}
                  className="font-semibold text-brand hover:text-brand-dark"
                >
                  {image.fileName}
                </a>
                <p className="mt-1 text-xs text-muted">
                  {image.tutor.name} · {image.bookingCode} ·{" "}
                  {dateTime.format(image.createdAt)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      {recentFlags.length > 0 ? (
        <section className="mt-8">
          <h2 className="text-lg font-bold">Recently reviewed</h2>
          <ul className="mt-3 space-y-2">
            {recentFlags.map((flag) => (
              <li
                key={flag.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-paper px-4 py-3 text-sm"
              >
                <div>
                  <p className="font-medium">
                    {flag.booking?.code ?? "No booking"} ·{" "}
                    {flagLabel[flag.type] ?? flag.type}
                  </p>
                  <p className="text-xs text-muted">
                    {flag.sender.name} ·{" "}
                    {flag.resolvedAt ? dateTime.format(flag.resolvedAt) : "—"}
                  </p>
                  {flag.resolutionNote ? (
                    <p className="mt-1 max-w-xl text-xs text-muted">
                      {flag.resolutionNote}
                    </p>
                  ) : null}
                </div>
                <span
                  className={`pill ${
                    statusStyle[flag.status] ?? "bg-cream text-muted"
                  }`}
                >
                  {flag.status.toLowerCase()}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
