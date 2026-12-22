"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { postJson } from "@/lib/client-api";
import { InviteLinkBox } from "./InviteLinkBox";

/** Resend (new link, new 3 days) or cancel a waiting invite. */
export function AdminInviteActions({
  inviteId,
  email,
  canResend,
}: {
  inviteId: string;
  email: string;
  canResend: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<"resend" | "revoke" | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resent, setResent] = useState<{ message: string; inviteUrl: string } | null>(null);

  async function run(action: "resend" | "revoke") {
    setBusy(action);
    setError(null);
    const response = await postJson<{ message: string; inviteUrl?: string }>(
      `/api/admin/team/invites/${inviteId}/${action}`,
      {},
    );
    setBusy(null);
    if (!response.ok) {
      setError(response.error.message);
      return;
    }
    if (action === "resend" && response.data.inviteUrl) {
      setResent({ message: response.data.message, inviteUrl: response.data.inviteUrl });
    }
    setConfirmCancel(false);
    router.refresh();
  }

  return (
    <div className="w-full sm:w-auto sm:text-right">
      <div className="flex flex-wrap gap-2 sm:justify-end">
        {canResend ? (
          <button type="button" className="btn-secondary min-h-9 px-3 py-1.5 text-sm" disabled={busy !== null} onClick={() => void run("resend")}>
            {busy === "resend" ? "Sending…" : "Resend"}
          </button>
        ) : null}
        {confirmCancel ? (
          <>
            <button type="button" className="btn min-h-9 bg-margin px-3 py-1.5 text-sm text-white hover:bg-margin-text" disabled={busy !== null} onClick={() => void run("revoke")}>
              {busy === "revoke" ? "Cancelling…" : `Yes, cancel invite to ${email}`}
            </button>
            <button type="button" className="btn-secondary min-h-9 px-3 py-1.5 text-sm" onClick={() => setConfirmCancel(false)}>
              Keep it
            </button>
          </>
        ) : (
          <button type="button" className="btn-secondary min-h-9 px-3 py-1.5 text-sm" onClick={() => setConfirmCancel(true)}>
            Cancel invite
          </button>
        )}
      </div>
      {error ? <p className="error-box mt-2 text-left" role="alert">{error}</p> : null}
      {resent ? <div className="text-left"><InviteLinkBox message={resent.message} url={resent.inviteUrl} /></div> : null}
    </div>
  );
}
