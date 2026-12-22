/* eslint-disable @next/next/no-img-element */
"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { postJson } from "@/lib/client-api";
import { TUTOR_REVIEW_CHECKS, type TutorReviewCheckKey } from "@/lib/people";
import { ProtectedVideo } from "@/components/kit/ProtectedVideo";

type Change = {
  field: string;
  label: string;
  media: "image" | "video" | null;
  before: string | null;
  after: string | null;
};

/** A live tutor's waiting profile change (D084): old and new side by side. */
export function AdminTutorEditReview(props: {
  editId: string;
  sentAt: string;
  changes: Change[];
  checks: TutorReviewCheckKey[];
  coursesInUse: string[];
}) {
  const router = useRouter();
  const [ticked, setTicked] = useState<Set<string>>(new Set());
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState<"approve" | "reject" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const checks = TUTOR_REVIEW_CHECKS.filter((check) => props.checks.includes(check.key));
  const allTicked = checks.every((check) => ticked.has(check.key));

  async function decide(action: "approve" | "reject") {
    setBusy(action);
    setError(null);
    const result = await postJson(
      `/api/admin/tutor-edits/${props.editId}/${action}`,
      action === "approve" ? { checks: [...ticked] } : { reason },
    );
    setBusy(null);
    if (!result.ok) {
      setError(result.error.message);
      return;
    }
    router.refresh();
  }

  return (
    <section className="card mt-6 border-highlight p-5" aria-labelledby="edit-heading">
      <h2 id="edit-heading" className="text-lg font-bold">
        Profile changes waiting
      </h2>
      <p className="mt-1 text-sm text-muted">
        Sent {props.sentAt}. Students see the old version until you approve.
      </p>

      <ul className="mt-4 space-y-3">
        {props.changes.map((change) => (
          <li key={change.field} className="rounded-xl border border-rule p-3">
            <p className="text-sm font-semibold">{change.label}</p>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              <Side title="Now" media={change.media} value={change.before} />
              <Side title="New" media={change.media} value={change.after} isNew />
            </div>
          </li>
        ))}
      </ul>

      {props.coursesInUse.length > 0 ? (
        <p className="mt-3 rounded-xl border border-rule bg-panel px-3 py-2 text-sm">
          {props.coursesInUse.join(", ")} has sessions or a group class already set up. Those still go ahead, and an open
          class keeps selling seats. No new one-on-one bookings once you approve.
        </p>
      ) : null}

      {checks.length > 0 ? (
        <ul className="mt-4 space-y-2">
          {checks.map((check) => (
            <li key={check.key}>
              <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border border-line px-3 py-2.5 text-sm has-checked:border-ballpoint has-checked:bg-ballpoint-soft/40">
                <input
                  type="checkbox"
                  className="mt-0.5 size-5 shrink-0 accent-ballpoint"
                  checked={ticked.has(check.key)}
                  disabled={busy !== null}
                  onChange={() =>
                    setTicked((prev) => {
                      const next = new Set(prev);
                      if (next.has(check.key)) next.delete(check.key);
                      else next.add(check.key);
                      return next;
                    })
                  }
                />
                <span>
                  <span className="block font-semibold">{check.label}</span>
                  <span className="block text-xs leading-5 text-muted">{check.hint}</span>
                </span>
              </label>
            </li>
          ))}
        </ul>
      ) : null}

      {error ? <div className="error-box mt-3">{error}</div> : null}

      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <button
          type="button"
          className="btn-primary w-full sm:w-auto"
          disabled={!allTicked || busy !== null}
          onClick={() => void decide("approve")}
        >
          {busy === "approve" ? "Approving…" : "Approve changes"}
        </button>
        <button
          type="button"
          className="btn-secondary w-full sm:w-auto"
          disabled={busy !== null}
          onClick={() => setRejecting(!rejecting)}
        >
          {rejecting ? "Cancel" : "Ask for changes"}
        </button>
      </div>

      {rejecting ? (
        <div className="mt-4 border-t border-line pt-4">
          <label htmlFor="edit-reason" className="label">
            What should the tutor fix?
          </label>
          <textarea
            id="edit-reason"
            className="field min-h-28 resize-y"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            maxLength={600}
          />
          <p className="mt-1 text-xs leading-5 text-muted">The tutor gets this by email exactly as written.</p>
          <button
            type="button"
            className="btn-primary mt-3 w-full sm:w-auto"
            disabled={busy !== null || reason.trim().length < 10}
            onClick={() => void decide("reject")}
          >
            {busy === "reject" ? "Sending…" : "Send and ask for changes"}
          </button>
        </div>
      ) : null}
    </section>
  );
}

function Side(props: { title: string; media: Change["media"]; value: string | null; isNew?: boolean }) {
  return (
    <div className={props.isNew ? "min-w-0 rounded-lg bg-brand-soft/60 p-2.5" : "min-w-0 rounded-lg bg-panel p-2.5"}>
      <p className="text-xs font-semibold text-muted">{props.title}</p>
      {!props.value ? (
        <p className="mt-1 text-sm text-muted">None</p>
      ) : props.media === "image" ? (
        <img src={props.value} alt={`${props.title} profile photo`} className="mt-1 size-28 rounded-xl object-cover" />
      ) : props.media === "video" ? (
        <ProtectedVideo src={props.value} preload="metadata" className="mt-1 w-full rounded-lg" />
      ) : (
        <p className="mt-1 whitespace-pre-line break-words text-sm leading-6">{props.value}</p>
      )}
    </div>
  );
}
