"use client";

import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AuthCard } from "@/components/auth/AuthCard";
import { postJson } from "@/lib/client-api";

export function JoinTeamForm({
  token,
  email,
  roleLabel,
  inviterName,
}: {
  token: string;
  email: string;
  roleLabel: string;
  inviterName: string | null;
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (password !== confirm) {
      setError("The passwords don't match. Please try again.");
      return;
    }

    setSubmitting(true);
    const result = await postJson<{ email: string }>("/api/team-invite/accept", { token, name, password });
    if (!result.ok) {
      setError(result.error.message);
      setSubmitting(false);
      return;
    }

    const signedIn = await signIn("credentials", { email, password, code: "", redirect: false });
    if (!signedIn || signedIn.error) {
      router.push("/login?callbackUrl=/admin");
      return;
    }
    router.push("/admin");
    router.refresh();
  }

  return (
    <AuthCard
      title="Join the itakitaa team"
      subtitle={`${inviterName ? `${inviterName} invited you` : "You're invited"} to the admin panel as ${roleLabel}.`}
      footer="This account is only for admin work. Keep your password to yourself; nobody from itakitaa will ever ask for it."
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {error ? <div className="error-box" role="alert">{error}</div> : null}

        <div>
          <span className="label">Email</span>
          <p className="break-all rounded-card border border-rule bg-panel px-3 py-2.5 text-sm">{email}</p>
        </div>

        <div>
          <label htmlFor="team-name" className="label">
            Your name
          </label>
          <input
            id="team-name"
            className="field"
            value={name}
            onChange={(event) => setName(event.target.value)}
            autoComplete="name"
            required
          />
        </div>

        <div>
          <label htmlFor="team-password" className="label">
            Password
          </label>
          <input
            id="team-password"
            type="password"
            className="field"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="new-password"
            placeholder="At least 12 characters"
            required
          />
        </div>

        <div>
          <label htmlFor="team-confirm" className="label">
            Confirm password
          </label>
          <input
            id="team-confirm"
            type="password"
            className="field"
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
            autoComplete="new-password"
            required
          />
        </div>

        <button type="submit" className="btn-primary w-full" disabled={submitting}>
          {submitting ? "Setting up…" : "Create my admin account"}
        </button>
      </form>
    </AuthCard>
  );
}
