"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { deleteJson, postJson } from "@/lib/client-api";

/** Add, change or remove the parent who receives session notes (D069). */
export function ParentContactForm(props: {
  initialName: string;
  initialEmail: string;
  state: "none" | "waiting" | "confirmed";
}) {
  const router = useRouter();
  const [name, setName] = useState(props.initialName);
  const [email, setEmail] = useState(props.initialEmail);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [done, setDone] = useState<string | null>(null);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setFields({});
    setDone(null);
    const result = await postJson<{ message: string }>("/api/account/parent", { name, email });
    setBusy(false);
    if (!result.ok) {
      setError(result.error.message);
      setFields(result.error.fields ?? {});
      return;
    }
    setDone(result.data.message);
    router.refresh();
  }

  async function remove() {
    setBusy(true);
    setError(null);
    const result = await deleteJson<{ message: string }>("/api/account/parent");
    setBusy(false);
    if (!result.ok) {
      setError(result.error.message);
      return;
    }
    setName("");
    setEmail("");
    setDone(result.data.message);
    router.refresh();
  }

  return (
    <form onSubmit={save} className="space-y-4" noValidate>
      <div>
        <label htmlFor="parent-name" className="label">
          Their name
        </label>
        <input
          id="parent-name"
          className="field"
          value={name}
          onChange={(event) => setName(event.target.value)}
          autoComplete="off"
          placeholder="e.g. Ammu, or Nasrin Akter"
        />
        {fields.name ? <p className="mt-1 text-sm text-danger">{fields.name}</p> : null}
      </div>
      <div>
        <label htmlFor="parent-email" className="label">
          Their email
        </label>
        <input
          id="parent-email"
          type="email"
          inputMode="email"
          className="field"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          autoComplete="off"
          placeholder="parent@example.com"
        />
        {fields.email ? <p className="mt-1 text-sm text-danger">{fields.email}</p> : null}
      </div>
      {error ? <p className="error-box" role="alert">{error}</p> : null}
      {done ? <p className="success-box" role="status">{done}</p> : null}
      <div className="flex flex-wrap gap-2">
        <button type="submit" className="btn-primary" disabled={busy}>
          {busy
            ? "Saving..."
            : props.state === "none"
              ? "Send them an invitation"
              : props.state === "waiting"
                ? "Send the invitation again"
                : "Save"}
        </button>
        {props.state !== "none" ? (
          <button type="button" className="btn-secondary" disabled={busy} onClick={() => void remove()}>
            Stop sharing
          </button>
        ) : null}
      </div>
    </form>
  );
}
