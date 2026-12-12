"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, type ReactNode } from "react";
import { FileArrowUp } from "@phosphor-icons/react";
import { ReviewTimerBadge } from "@/components/admin/ReviewTimerBadge";
import { Badge } from "@/components/kit/Badge";
import {
  MATCH_PROBLEM_COPY,
  STATEMENT_MAX_BYTES,
  formatPaisa,
  type StatementColumns,
} from "@/lib/bkash-statement";
import { postJson } from "@/lib/client-api";
import type {
  MatchedPaymentView,
  StatementConfirmResult,
  StatementMatchView,
} from "@/server/services/statement-service";

type Override = { headerRow?: number; columns: StatementColumns };

const COLUMN_FIELDS: { key: keyof StatementColumns; label: string; optional: boolean }[] = [
  { key: "trxId", label: "Transaction ID", optional: false },
  { key: "amount", label: "Amount received", optional: false },
  { key: "sender", label: "Sender number", optional: true },
  { key: "time", label: "Date and time", optional: true },
];

/**
 * Upload a bKash statement CSV, see which waiting payments it backs, and
 * confirm the clean matches in one go (D061).
 */
export function AdminStatementMatcher() {
  const router = useRouter();
  const [fileName, setFileName] = useState<string | null>(null);
  const [csv, setCsv] = useState<string | null>(null);
  const [override, setOverride] = useState<Override | undefined>();
  const [view, setView] = useState<StatementMatchView | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState<"match" | "confirm" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<(StatementConfirmResult & { message: string }) | null>(null);
  const [editColumns, setEditColumns] = useState(false);

  async function runMatch(text: string, chosen?: Override) {
    setBusy("match");
    setError(null);
    const result = await postJson<{ result: StatementMatchView }>(
      "/api/admin/payments/statement/match",
      { csv: text, override: chosen },
    );
    setBusy(null);
    if (!result.ok) {
      setError(result.error.message);
      return;
    }
    const next = result.data.result;
    setView(next);
    if (next.ok) {
      setOverride({ headerRow: next.headerRow, columns: next.columns });
      setSelected(
        new Set(next.payments.filter((p) => p.outcome === "ready").map((p) => p.paymentId)),
      );
      setEditColumns(false);
    } else {
      setOverride({
        headerRow: next.headerRow,
        columns: { trxId: 0, amount: Math.min(1, next.headers.length - 1), sender: null, time: null },
      });
      setEditColumns(true);
    }
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    setOutcome(null);
    setView(null);
    if (file.size > STATEMENT_MAX_BYTES) {
      setError("That file is too large. Export a shorter date range (under 2 MB).");
      return;
    }
    const text = await file.text();
    setFileName(file.name);
    setCsv(text);
    setOverride(undefined);
    await runMatch(text);
  }

  async function confirmSelected() {
    if (!csv || selected.size === 0) return;
    const ok = globalThis.confirm(
      `Confirm ${selected.size} payment${selected.size === 1 ? "" : "s"}?\n\nEach booking becomes confirmed, the Meet link is released, and both people are emailed.`,
    );
    if (!ok) return;
    setBusy("confirm");
    setError(null);
    const result = await postJson<StatementConfirmResult & { message: string }>(
      "/api/admin/payments/statement/confirm",
      { csv, override, paymentIds: [...selected] },
    );
    setBusy(null);
    if (!result.ok) {
      setError(result.error.message);
      return;
    }
    setOutcome(result.data);
    router.refresh();
    await runMatch(csv, override);
  }

  const groups = useMemo(() => {
    const payments = view?.ok ? view.payments : [];
    return {
      ready: payments.filter((p) => p.outcome === "ready"),
      check: payments.filter((p) => p.outcome === "check"),
      missing: payments.filter((p) => p.outcome === "missing"),
    };
  }, [view]);

  const headers = view?.headers ?? [];

  return (
    <div className="mt-6 space-y-5">
      <label
        className="card flex cursor-pointer flex-col items-center gap-2 border-dashed px-6 py-8 text-center hover:border-ballpoint"
        htmlFor="statement-file"
      >
        <FileArrowUp aria-hidden size={32} className="text-ballpoint" />
        <span className="font-semibold">
          {fileName ? `${fileName} · choose another file` : "Choose a statement CSV"}
        </span>
        <span className="text-sm text-muted">
          Needs a transaction ID column and an amount column. Sender and date help but are optional.
        </span>
        <input
          id="statement-file"
          type="file"
          accept=".csv,text/csv"
          className="sr-only"
          onChange={(event) => void onFile(event.target.files?.[0])}
        />
      </label>

      {busy === "match" ? <p className="text-sm text-muted">Reading the statement…</p> : null}
      {error ? <div className="error-box">{error}</div> : null}
      {outcome ? (
        <div className={outcome.confirmed.length > 0 ? "success-box" : "error-box"}>
          <p className="font-semibold">{outcome.message}</p>
          {outcome.skipped.length > 0 ? (
            <ul className="mt-1 list-disc pl-5">
              {outcome.skipped.map((s) => (
                <li key={s.paymentId}>
                  {s.bookingCode ?? "A payment"}: {s.reason}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      {view && !view.ok ? <div className="error-box">{view.message}</div> : null}

      {view && override && (editColumns || !view.ok) ? (
        <section className="card p-4">
          <h2 className="font-bold">Which columns hold what?</h2>
          <p className="mt-1 text-sm text-muted">Headers from row {override.headerRow !== undefined ? override.headerRow + 1 : 1} of the file.</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-4">
            {COLUMN_FIELDS.map((field) => (
              <label key={field.key} className="text-sm">
                <span className="label">{field.label}</span>
                <select
                  className="input"
                  value={override.columns[field.key] ?? ""}
                  onChange={(event) => {
                    const value = event.target.value === "" ? null : Number(event.target.value);
                    setOverride({
                      ...override,
                      columns: { ...override.columns, [field.key]: value } as StatementColumns,
                    });
                  }}
                >
                  {field.optional ? <option value="">Not in this file</option> : null}
                  {headers.map((header, index) => (
                    <option key={`${header}-${index}`} value={index}>
                      {header || `Column ${index + 1}`}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
          <button
            type="button"
            className="btn-primary mt-3 min-h-10 px-3 py-2 text-sm"
            disabled={!csv || busy !== null}
            onClick={() => csv && void runMatch(csv, override)}
          >
            Match with these columns
          </button>
        </section>
      ) : null}

      {view?.ok ? (
        <>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <Badge>{view.rowCount} money-in rows read</Badge>
            <Badge tone="brand">{groups.ready.length} ready</Badge>
            <Badge tone={groups.check.length > 0 ? "warning" : "neutral"}>
              {groups.check.length} need a look
            </Badge>
            <Badge>{groups.missing.length} not in statement</Badge>
            <Badge tone="highlight">{view.unclaimedTotal} with no booking</Badge>
            {!editColumns ? (
              <button
                type="button"
                className="text-sm font-semibold text-ballpoint hover:text-ballpoint-dark"
                onClick={() => setEditColumns(true)}
              >
                Columns: {headers[view.columns.trxId]} · {headers[view.columns.amount]}
                {view.columns.sender !== null ? ` · ${headers[view.columns.sender]}` : ""} (change)
              </button>
            ) : null}
          </div>

          <MatchSection
            title="Ready to confirm"
            note="TrxID found once, exact amount, sender agrees, and the TrxID isn't used anywhere else."
            rows={groups.ready}
            empty="No waiting payment is fully backed by this statement."
            selectable
            selected={selected}
            onToggle={(id) => {
              const next = new Set(selected);
              if (next.has(id)) next.delete(id);
              else next.add(id);
              setSelected(next);
            }}
            footer={
              groups.ready.length > 0 ? (
                <button
                  type="button"
                  className="btn-primary w-full sm:w-auto"
                  disabled={selected.size === 0 || busy !== null}
                  onClick={() => void confirmSelected()}
                >
                  {busy === "confirm"
                    ? "Confirming…"
                    : `Confirm ${selected.size} payment${selected.size === 1 ? "" : "s"}`}
                </button>
              ) : null
            }
          />
          <MatchSection
            title="Need a look"
            note="Found in the statement, but something doesn't line up. Open each one and decide."
            rows={groups.check}
            empty="Nothing odd."
          />
          <MatchSection
            title="Not in this statement"
            note="The TrxID isn't in the file. It may be newer than the export, or wrong."
            rows={groups.missing}
            empty="Every waiting payment appears in the statement."
          />

          {view.unclaimed.length > 0 ? (
            <section className="card p-4">
              <h2 className="font-bold">Money in with no booking</h2>
              <p className="mt-1 text-sm text-muted">
                No payment, refund or payout carries these TrxIDs. A student may have paid without
                submitting, or the money is unrelated.
                {view.unclaimedTotal > view.unclaimed.length
                  ? ` Showing ${view.unclaimed.length} of ${view.unclaimedTotal}.`
                  : ""}
              </p>
              <ul className="mt-3 divide-y divide-rule text-sm">
                {view.unclaimed.map((row) => (
                  <li key={`${row.trxId}-${row.line}`} className="flex flex-wrap justify-between gap-2 py-2">
                    <span className="font-mono">{row.trxId}</span>
                    <span className="font-semibold">{formatPaisa(row.amountPaisa)}</span>
                    <span className="text-muted">{row.sender ?? "—"}</span>
                    <span className="text-muted">{row.time ?? `Row ${row.line}`}</span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </>
      ) : null}
    </div>
  );
}

function MatchSection(props: {
  title: string;
  note: string;
  rows: MatchedPaymentView[];
  empty: string;
  selectable?: boolean;
  selected?: Set<string>;
  onToggle?: (id: string) => void;
  footer?: ReactNode;
}) {
  return (
    <section className="card p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-bold">{props.title}</h2>
        <span className="text-sm text-muted">{props.rows.length}</span>
      </div>
      <p className="mt-1 text-sm text-muted">{props.note}</p>
      {props.rows.length === 0 ? (
        <p className="mt-3 text-sm text-muted">{props.empty}</p>
      ) : (
        <ul className="mt-3 divide-y divide-rule">
          {props.rows.map((p) => (
            <li key={p.paymentId} className="flex gap-3 py-3">
              {props.selectable ? (
                <input
                  type="checkbox"
                  className="mt-1 h-5 w-5 shrink-0"
                  aria-label={`Confirm ${p.bookingCode}`}
                  checked={props.selected?.has(p.paymentId) ?? false}
                  onChange={() => props.onToggle?.(p.paymentId)}
                />
              ) : null}
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold">
                      ৳{p.amountDue}{" "}
                      <Link
                        href={`/admin/payments/${p.paymentId}`}
                        className="font-normal text-ballpoint hover:text-ballpoint-dark"
                      >
                        {p.bookingCode}
                      </Link>
                    </p>
                    <p className="text-sm text-muted">
                      {p.studentName} · {p.tutorName}
                      {p.classTitle ? ` · ${p.classTitle}` : ""}
                    </p>
                  </div>
                  <ReviewTimerBadge submittedAt={p.submittedAt} expiresAt={p.reviewExpiresAt} />
                </div>
                <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-4">
                  <div>
                    <dt className="text-xs text-muted">TrxID</dt>
                    <dd className="break-all font-mono">{p.trxId ?? "—"}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted">Sender (student said)</dt>
                    <dd>{p.senderPhone ?? "—"}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted">Statement amount</dt>
                    <dd>{p.row ? formatPaisa(p.row.amountPaisa) : "—"}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted">Statement sender</dt>
                    <dd>{p.row?.sender ?? "—"}</dd>
                  </div>
                </dl>
                {p.problems.length > 0 || p.otherUses.length > 0 ? (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {p.problems.map((problem) => (
                      <Badge key={problem} tone="warning">
                        {MATCH_PROBLEM_COPY[problem]}
                      </Badge>
                    ))}
                    {p.otherUses.map((use) => (
                      <Badge key={use.label} tone="warning">
                        Also on: {use.label}
                      </Badge>
                    ))}
                  </div>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
      {props.footer ? <div className="mt-3 border-t border-rule pt-3">{props.footer}</div> : null}
    </section>
  );
}
