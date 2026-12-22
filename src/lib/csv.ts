/**
 * CSV for the Finance downloads (D081). Excel and Google Sheets open it
 * cleanly: UTF-8 with a byte-order mark (so ৳ and Bangla names survive),
 * CRLF line ends, and every field quoted when it needs to be.
 */

export type CsvValue = string | number | null | undefined;

/**
 * A cell a spreadsheet would run as a formula ("=", "+", "-", "@", tab or
 * carriage return first) gets a leading apostrophe. Plain negative numbers
 * passed as numbers are left alone.
 */
export function csvCell(value: CsvValue): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "number") return String(value);
  let text = value;
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(header: readonly string[], rows: readonly CsvValue[][]): string {
  const lines = [header.map(csvCell).join(","), ...rows.map((row) => row.map(csvCell).join(","))];
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}

export function csvResponse(filename: string, body: string): Response {
  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename.replace(/[^\w.-]/g, "_")}"`,
      "Cache-Control": "no-store",
    },
  });
}
