"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { postJson } from "@/lib/client-api";
import { InviteLinkBox } from "./InviteLinkBox";

type RoleOption = { role: string; label: string; summary: string };

/**
 * Owner-only invite form (D082). While invites are closed (until admin
 * two-factor is live) the form shows but can't send.
 */
export function AdminInviteForm({ open, roles }: { open: boolean; roles: RoleOption[] }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ message: string; inviteUrl: string } | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setResult(null);
    const response = await postJson<{ message: string; inviteUrl: string }>("/api/admin/team/invites", { email, role });
    setBusy(false);
    if (!response.ok) {
      setError(response.error.message);
      return;
    }
    setResult(response.data);
    setEmail("");
    setRole("");
    router.refresh();
  }

  return (
    <form onSubmit={(e) => void submit(e)} className="mt-4">
      {!open ? (
        <p className="mb-4 rounded-card border border-highlighter bg-highlighter-soft px-4 py-3 text-sm leading-6 text-highlighter-ink">
          Invites open once two-factor sign-in is live for admins, so every new teammate sets up an
          authenticator code before their first visit.
        </p>
      ) : null}
      <fieldset disabled={!open || busy} className="grid gap-4 disabled:opacity-60">
        <label className="text-sm">
          <span className="label">Work email</span>
          <input
            type="email"
            required
            className="input"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@company.com"
            autoComplete="off"
          />
        </label>
        <div role="radiogroup" aria-label="Role" className="grid gap-2 sm:grid-cols-2">
          {roles.map((option) => (
            <label
              key={option.role}
              className="flex cursor-pointer gap-3 rounded-card border border-rule bg-paper p-3 text-sm has-[:checked]:border-ballpoint has-[:checked]:bg-ballpoint-soft"
            >
              <input
                type="radio"
                name="role"
                value={option.role}
                checked={role === option.role}
                onChange={() => setRole(option.role)}
                className="mt-1"
                required
              />
              <span>
                <span className="font-semibold">{option.label}</span>
                <span className="mt-0.5 block text-xs leading-5 text-muted">{option.summary}</span>
              </span>
            </label>
          ))}
        </div>
        <div>
          <button type="submit" className="btn-primary w-full sm:w-auto" disabled={!email || !role}>
            {busy ? "Sending…" : "Send invite"}
          </button>
        </div>
      </fieldset>
      {error ? <p className="error-box mt-3" role="alert">{error}</p> : null}
      {result ? <InviteLinkBox message={result.message} url={result.inviteUrl} /> : null}
    </form>
  );
}
