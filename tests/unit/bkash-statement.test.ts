import { describe, expect, it } from "vitest";
import {
  detectColumns,
  formatPaisa,
  matchStatement,
  normalizePhone,
  parseAmountPaisa,
  parseBkashStatement,
  parseCsv,
  phonesMatch,
  type OtherTrxUse,
} from "@/lib/bkash-statement";

describe("parseCsv", () => {
  it("handles quotes, doubled quotes, CRLF and a BOM", () => {
    const rows = parseCsv('﻿a,"b, c","say ""hi"""\r\n1,2,3\n');
    expect(rows).toEqual([
      ["a", "b, c", 'say "hi"'],
      ["1", "2", "3"],
    ]);
  });

  it("detects semicolons and tabs", () => {
    expect(parseCsv("a;b\n1;2")).toEqual([["a", "b"], ["1", "2"]]);
    expect(parseCsv("a\tb\n1\t2")).toEqual([["a", "b"], ["1", "2"]]);
  });
});

describe("amounts and phones", () => {
  it("reads amounts into paisa", () => {
    expect(parseAmountPaisa("1,200.50")).toBe(120050);
    expect(parseAmountPaisa("Tk 850")).toBe(85000);
    expect(parseAmountPaisa("৳ ৮৫০")).toBe(85000);
    expect(parseAmountPaisa("")).toBeNull();
    expect(parseAmountPaisa("-50")).toBeNull();
    expect(parseAmountPaisa("0.00")).toBeNull();
    expect(formatPaisa(120050)).toBe("৳1200.50");
    expect(formatPaisa(85000)).toBe("৳850");
  });

  it("normalises Bangladeshi numbers and honours statement masks", () => {
    expect(normalizePhone("+880 1712-345678")).toBe("01712345678");
    expect(phonesMatch("8801712345678", "01712345678")).toBe(true);
    expect(phonesMatch("017XXXXX678", "01712345678")).toBe(true);
    expect(phonesMatch("017XXXXX679", "01712345678")).toBe(false);
    expect(phonesMatch("01812345678", "01712345678")).toBe(false);
  });
});

describe("column detection", () => {
  it("finds TrxID, credit amount, sender and date by header name", () => {
    expect(
      detectColumns(["Date", "Transaction ID", "Transaction Type", "From Wallet", "To Wallet", "Debit", "Credit", "Balance"]),
    ).toEqual({ trxId: 1, amount: 6, sender: 3, time: 0 });
    expect(detectColumns(["TrxID", "Amount", "Sender"])).toEqual({
      trxId: 0,
      amount: 1,
      sender: 2,
      time: null,
    });
  });

  it("does not take a date or type column for the TrxID, or a fee for the amount", () => {
    expect(detectColumns(["Transaction Date", "Transaction Type", "Fee"])).toBeNull();
    expect(detectColumns(["Trx ID", "Fee", "Amount"])?.amount).toBe(2);
  });
});

describe("parseBkashStatement", () => {
  const csv = [
    "Statement for 01700000000,,,",
    "",
    "Transaction ID,Date,From,Amount",
    "ab12cd34ef,2026-12-01 10:00,01712345678,850.00",
    "GH56IJ78KL,2026-12-01 11:00,01812345678,\"1,200\"",
    "Total,,,2050",
  ].join("\n");

  it("skips preamble rows and totals", () => {
    const parsed = parseBkashStatement(csv);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.headerRow).toBe(2);
    expect(parsed.rows.map((r) => [r.trxId, r.amountPaisa, r.line])).toEqual([
      ["AB12CD34EF", 85000, 4],
      ["GH56IJ78KL", 120000, 5],
    ]);
    expect(parsed.skipped).toBe(1);
  });

  it("asks for columns when it can't find them, and accepts the admin's pick", () => {
    const odd = "Ref,Taka in,Who\nAB12CD34EF,850,01712345678";
    const guess = parseBkashStatement(odd);
    expect(guess.ok).toBe(false);
    const picked = parseBkashStatement(odd, {
      columns: { trxId: 0, amount: 1, sender: 2, time: null },
    });
    expect(picked.ok && picked.rows[0]).toMatchObject({ trxId: "AB12CD34EF", amountPaisa: 85000 });
  });
});

describe("matchStatement", () => {
  const rows = [
    { line: 2, trxId: "AAA111", amountPaisa: 85000, sender: "01712345678", time: null },
    { line: 3, trxId: "BBB222", amountPaisa: 80000, sender: "01712345678", time: null },
    { line: 4, trxId: "CCC333", amountPaisa: 50000, sender: "01999999999", time: null },
    { line: 5, trxId: "DDD444", amountPaisa: 50000, sender: null, time: null },
    { line: 6, trxId: "DDD444", amountPaisa: 50000, sender: null, time: null },
    { line: 7, trxId: "EEE555", amountPaisa: 40000, sender: null, time: null },
  ];
  const pay = (id: string, trxId: string | null, amountDue: number, senderPhone = "01712345678") => ({
    id,
    trxId,
    amountDue,
    senderPhone,
  });

  it("marks only clean, unique, exact matches as ready", () => {
    const usedElsewhere = new Map<string, OtherTrxUse[]>([
      ["p6", [{ kind: "payment", label: "Payment for ITK-1 (confirmed)" }]],
    ]);
    const result = matchStatement({
      rows,
      payments: [
        pay("p1", "aaa111", 850),
        pay("p2", "BBB222", 850),
        pay("p3", "CCC333", 500),
        pay("p4", "DDD444", 500),
        pay("p5", "ZZZ999", 500),
        pay("p6", "EEE555", 400),
        pay("p7", null, 400),
      ],
      usedElsewhere,
      knownTrxIds: new Set(["AAA111", "BBB222", "CCC333", "DDD444", "EEE555"]),
    });
    const outcome = Object.fromEntries(
      result.payments.map((p) => [p.paymentId, p.outcome === "check" ? p.problems : p.outcome]),
    );
    expect(outcome).toEqual({
      p1: "ready",
      p2: ["AMOUNT_DIFFERS"],
      p3: ["SENDER_DIFFERS"],
      p4: ["TRX_TWICE_IN_STATEMENT"],
      p5: "missing",
      p6: ["TRX_USED_ELSEWHERE"],
      p7: "missing",
    });
    expect(result.unclaimed).toEqual([]);
  });

  it("lists statement money that nothing in the system claims", () => {
    const result = matchStatement({
      rows,
      payments: [],
      usedElsewhere: new Map(),
      knownTrxIds: new Set(["AAA111"]),
    });
    expect(result.unclaimed.map((r) => r.trxId)).toEqual([
      "BBB222",
      "CCC333",
      "DDD444",
      "DDD444",
      "EEE555",
    ]);
  });
});

describe("money in versus money out", () => {
  it("skips cash out and sent money when the statement has a type column", () => {
    const csv = [
      "Transaction ID,Transaction Type,Amount",
      "AB12CD34EF,Send Money Received,850",
      "GH56IJ78KL,Cash Out,500",
      "MN90OP12QR,Send Money,200",
      "YZ12AB34CD,Payment,400",
      "ST34UV56WX,Cash In,300",
    ].join("\n");
    const parsed = parseBkashStatement(csv);
    expect(parsed.ok && parsed.rows.map((r) => r.trxId)).toEqual(["AB12CD34EF", "YZ12AB34CD", "ST34UV56WX"]);
  });
});

describe("the sample statement in docs", () => {
  it("parses into three money-in rows", async () => {
    const { readFile } = await import("node:fs/promises");
    const text = await readFile("docs/samples/bkash-statement-example.csv", "utf8");
    const parsed = parseBkashStatement(text);
    expect(parsed.ok && parsed.rows.map((r) => r.trxId)).toEqual([
      "EXAMPLE0001",
      "EXAMPLE0002",
      "EXAMPLE0003",
    ]);
  });
});
