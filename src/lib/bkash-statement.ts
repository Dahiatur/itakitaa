/**
 * bKash statement matching (D061). The admin exports the account statement
 * as CSV and the panel lines its rows up with payments waiting for review.
 * Statement layouts differ between the app, the web portal and a Personal
 * Retail Account, so columns are found by their header names and the admin
 * can pick them by hand when the guess is wrong.
 *
 * Pure functions only: parsing, column detection and matching. Nothing here
 * reads or writes the database, so a match is always safe to run.
 */

export type StatementColumns = {
  trxId: number;
  amount: number;
  sender: number | null;
  time: number | null;
};

export type StatementRow = {
  /** 1-based line in the file, for "row 14" in messages. */
  line: number;
  trxId: string;
  /** Amount in paisa, so ৳850.50 never rounds into ৳851. */
  amountPaisa: number;
  sender: string | null;
  time: string | null;
};

export type ParsedStatement =
  | {
      ok: true;
      headerRow: number;
      headers: string[];
      columns: StatementColumns;
      rows: StatementRow[];
      /** Rows with no TrxID or no positive amount (debits, totals, blanks). */
      skipped: number;
    }
  | {
      ok: false;
      message: string;
      headerRow: number;
      headers: string[];
    };

export const STATEMENT_MAX_BYTES = 2_000_000;
export const STATEMENT_MAX_ROWS = 20_000;

/** RFC 4180-style CSV: quoted fields, doubled quotes, CRLF or LF. */
export function parseCsv(text: string): string[][] {
  const input = text.replace(/^﻿/, "");
  const delimiter = detectDelimiter(input);
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;

  for (let i = 0; i < input.length; i += 1) {
    const char = input[i];
    if (quoted) {
      if (char === '"') {
        if (input[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          quoted = false;
        }
      } else {
        field += char;
      }
      continue;
    }
    if (char === '"' && field.length === 0) {
      quoted = true;
    } else if (char === delimiter) {
      row.push(field);
      field = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && input[i + 1] === "\n") i += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += char;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.map((cells) => cells.map((cell) => cell.trim()));
}

function detectDelimiter(text: string): string {
  const firstLines = text.split(/\r?\n/, 5).join("\n");
  const counts = [",", ";", "\t"].map((d) => ({
    d,
    n: firstLines.split(d).length - 1,
  }));
  counts.sort((a, b) => b.n - a.n);
  return counts[0].n > 0 ? counts[0].d : ",";
}

/** Same normalisation the payment form uses when a student submits. */
export function normalizeTrxId(value: string): string {
  return value.trim().replace(/\s+/g, "").toUpperCase();
}

const BANGLA_DIGITS = "০১২৩৪৫৬৭৮৯";

function asciiDigits(value: string): string {
  return value.replace(/[০-৯]/g, (d) => String(BANGLA_DIGITS.indexOf(d)));
}

/** "1,200.50", "Tk 850", "৳ 850.00", "(850)" → paisa; null if not a positive amount. */
export function parseAmountPaisa(value: string): number | null {
  const cleaned = asciiDigits(value)
    .replace(/(tk\.?|bdt|taka|৳)/gi, "")
    .replace(/[,\s]/g, "");
  if (!/^\+?\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const paisa = Math.round(Number(cleaned) * 100);
  return paisa > 0 ? paisa : null;
}

/**
 * The last 11 digits of a Bangladeshi mobile number ("01XXXXXXXXX").
 * Statement masks ("017****5678") keep their mask characters as "*".
 */
export function normalizePhone(value: string): string | null {
  const compact = asciiDigits(value).replace(/[xX•]/g, "*").replace(/[^\d*]/g, "");
  if (compact.replace(/\*/g, "").length < 3) return null;
  const local = compact.startsWith("880") ? compact.slice(2) : compact;
  return local.length >= 11 ? local.slice(-11) : local;
}

/** True when the numbers agree on every digit the statement shows. */
export function phonesMatch(statement: string, submitted: string): boolean {
  const a = normalizePhone(statement);
  const b = normalizePhone(submitted);
  if (!a || !b || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== "*" && b[i] !== "*" && a[i] !== b[i]) return false;
  }
  return true;
}

const TRX_HEADER = /^(trx|txn|trnx|trans(action)?)[\s._-]*(id|no\.?|number|#|ref(erence)?)$|^(trxid|txnid|trnxid|trx|txn)$/i;
const CREDIT_HEADER = /credit|received|cash[\s-]*in|\bin\b/i;
const AMOUNT_HEADER = /amount|\btk\b|taka|bdt|৳/i;
const NOT_AMOUNT = /fee|charge|balance|debit|\bout\b|commission|vat/i;
const SENDER_HEADER = /from|sender|counter[\s-]*party|wallet|account|msisdn|mobile|phone|number|customer/i;
const NOT_SENDER = /^to\b|receiver|recipient|trx|txn|transaction|reference|balance/i;
const TIME_HEADER = /date|time/i;
const TYPE_HEADER = /type|description|particular|narration|details/i;

/**
 * "Cash Out", "Send Money", "Transfer to bank": money that left the account.
 * "Payment" is left alone: on a merchant statement it is money coming in.
 */
export function isOutgoing(type: string): boolean {
  if (!type) return false;
  if (/receiv|cash[\s-]*in|credit|refund in|\bin\b/i.test(type)) return false;
  return /cash[\s-]*out|send|sent|pay bill|debit|withdraw|transfer|mobile recharge|airtime/i.test(type);
}

/** Guesses the columns from one header row; null when TrxID or amount is missing. */
export function detectColumns(headers: string[]): StatementColumns | null {
  const find = (test: (h: string) => boolean) => headers.findIndex(test);

  const trxId = find((h) => TRX_HEADER.test(h.trim()));
  const credit = find(
    (h) =>
      CREDIT_HEADER.test(h) &&
      !NOT_AMOUNT.test(h) &&
      !TIME_HEADER.test(h) &&
      !/from|wallet|number|account|phone|mobile|type/i.test(h),
  );
  const amount =
    credit >= 0 ? credit : find((h) => AMOUNT_HEADER.test(h) && !NOT_AMOUNT.test(h));
  if (trxId < 0 || amount < 0) return null;

  const sender = find((h) => SENDER_HEADER.test(h) && !NOT_SENDER.test(h.trim()));
  const time = find((h) => TIME_HEADER.test(h));
  return {
    trxId,
    amount,
    sender: sender >= 0 && sender !== trxId && sender !== amount ? sender : null,
    time: time >= 0 ? time : null,
  };
}

function firstNonEmptyRow(table: string[][]): number {
  const index = table.findIndex((row) => row.some((cell) => cell !== ""));
  return index < 0 ? 0 : index;
}

/**
 * Parses a statement. With `override`, the admin's chosen columns win and the
 * header is the first non-empty row; otherwise the first row (of the first 20)
 * that has a TrxID and an amount column is the header.
 */
export function parseBkashStatement(
  text: string,
  override?: { headerRow?: number; columns: StatementColumns },
): ParsedStatement {
  const table = parseCsv(text);
  let headerRow = -1;
  let columns: StatementColumns | null = null;

  if (override) {
    headerRow = override.headerRow ?? firstNonEmptyRow(table);
    columns = override.columns;
  } else {
    for (let i = 0; i < Math.min(table.length, 20); i += 1) {
      const found = detectColumns(table[i]);
      if (found) {
        headerRow = i;
        columns = found;
        break;
      }
    }
  }

  if (!columns || headerRow < 0 || headerRow >= table.length) {
    const fallback = firstNonEmptyRow(table);
    return {
      ok: false,
      message:
        "We couldn't find a transaction ID column and an amount column. Pick them below.",
      headerRow: fallback,
      headers: table[fallback] ?? [],
    };
  }

  const headers = table[headerRow];
  // A "Transaction Type" column tells money in from money out (cash out, sent).
  const typeColumn = headers.findIndex((h) => TYPE_HEADER.test(h));
  const rows: StatementRow[] = [];
  let skipped = 0;
  for (let i = headerRow + 1; i < table.length && rows.length < STATEMENT_MAX_ROWS; i += 1) {
    const cells = table[i];
    if (cells.every((cell) => cell === "")) continue;
    const trxId = normalizeTrxId(cells[columns.trxId] ?? "");
    const amountPaisa = parseAmountPaisa(cells[columns.amount] ?? "");
    const type = typeColumn >= 0 ? (cells[typeColumn] ?? "") : "";
    if (!/^[A-Z0-9]{6,20}$/.test(trxId) || amountPaisa === null || isOutgoing(type)) {
      skipped += 1;
      continue;
    }
    rows.push({
      line: i + 1,
      trxId,
      amountPaisa,
      sender: columns.sender !== null ? cells[columns.sender] || null : null,
      time: columns.time !== null ? cells[columns.time] || null : null,
    });
  }

  return { ok: true, headerRow, headers, columns, rows, skipped };
}

export type WaitingPayment = {
  id: string;
  trxId: string | null;
  amountDue: number;
  senderPhone: string | null;
};

export type OtherTrxUse = {
  /** Where else the TrxID appears: another payment, a refund or a payout we sent. */
  kind: "payment" | "refund" | "payout";
  label: string;
};

export type MatchProblem =
  | "AMOUNT_DIFFERS"
  | "SENDER_DIFFERS"
  | "TRX_USED_ELSEWHERE"
  | "TRX_TWICE_IN_STATEMENT";

export type PaymentMatch =
  | { paymentId: string; outcome: "ready"; row: StatementRow }
  | { paymentId: string; outcome: "check"; row: StatementRow; problems: MatchProblem[] }
  | { paymentId: string; outcome: "missing" };

export type StatementMatch = {
  payments: PaymentMatch[];
  /** Money in the statement that no waiting payment or known TrxID claims. */
  unclaimed: StatementRow[];
};

/**
 * Lines up waiting payments with statement rows. A payment is "ready" only
 * when the TrxID is in the statement once, the amount is exact to the paisa,
 * the sender agrees (when the statement shows one), and the TrxID is not used
 * anywhere else in the system. Everything else needs a human.
 */
export function matchStatement(input: {
  rows: StatementRow[];
  payments: WaitingPayment[];
  /** TrxIDs used by records other than the payment itself, keyed by payment id. */
  usedElsewhere: Map<string, OtherTrxUse[]>;
  /** Every TrxID already known to the system (all payments, refunds, payouts). */
  knownTrxIds: Set<string>;
}): StatementMatch {
  const byTrx = new Map<string, StatementRow[]>();
  for (const row of input.rows) {
    const list = byTrx.get(row.trxId) ?? [];
    list.push(row);
    byTrx.set(row.trxId, list);
  }

  const payments: PaymentMatch[] = input.payments.map((payment) => {
    const trx = payment.trxId ? normalizeTrxId(payment.trxId) : "";
    const found = trx ? byTrx.get(trx) : undefined;
    if (!found || found.length === 0) {
      return { paymentId: payment.id, outcome: "missing" };
    }
    const row = found[0];
    const problems: MatchProblem[] = [];
    if (row.amountPaisa !== payment.amountDue * 100) problems.push("AMOUNT_DIFFERS");
    if (row.sender && payment.senderPhone && !phonesMatch(row.sender, payment.senderPhone)) {
      problems.push("SENDER_DIFFERS");
    }
    if ((input.usedElsewhere.get(payment.id) ?? []).length > 0) {
      problems.push("TRX_USED_ELSEWHERE");
    }
    if (found.length > 1) problems.push("TRX_TWICE_IN_STATEMENT");

    return problems.length === 0
      ? { paymentId: payment.id, outcome: "ready", row }
      : { paymentId: payment.id, outcome: "check", row, problems };
  });

  const unclaimed = input.rows.filter((row) => !input.knownTrxIds.has(row.trxId));
  return { payments, unclaimed };
}

export const MATCH_PROBLEM_COPY: Record<MatchProblem, string> = {
  AMOUNT_DIFFERS: "Amount in the statement is different",
  SENDER_DIFFERS: "Sender number is different",
  TRX_USED_ELSEWHERE: "TrxID is already used on another record",
  TRX_TWICE_IN_STATEMENT: "TrxID appears twice in the statement",
};

export function formatPaisa(paisa: number): string {
  const taka = Math.floor(paisa / 100);
  const rest = paisa % 100;
  return rest === 0 ? `৳${taka}` : `৳${taka}.${String(rest).padStart(2, "0")}`;
}
