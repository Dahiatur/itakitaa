import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { getSmsProviderName, isProduction } from "@/lib/env";
import { logger } from "@/lib/logger";

export type SmsMessage = {
  to: string;
  text: string;
};

async function sendWithConsole(message: SmsMessage): Promise<void> {
  if (isProduction) {
    throw new Error("Console SMS provider must never run in production.");
  }

  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const dir = path.join(process.cwd(), ".sms");
  const file = path.join(dir, `${stamp}-${message.to.replace(/\D/g, "")}.txt`);

  try {
    await mkdir(dir, { recursive: true });
    await writeFile(file, `To: ${message.to}\n\n${message.text}\n`, "utf8");
  } catch (error) {
    logger.warn("Could not save dev SMS to disk", { error: String(error) });
  }

  console.log("\n================ itakitaa SMS ================");
  console.log(`To:   ${message.to}`);
  console.log(message.text);
  console.log("==============================================\n");
}

/** 01712345678 -> 8801712345678, the format Bangladeshi SMS gateways expect. */
export function toBdInternational(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (/^8801[3-9]\d{8}$/.test(digits)) return digits;
  if (/^01[3-9]\d{8}$/.test(digits)) return `88${digits}`;
  throw new Error("Not a Bangladeshi mobile number.");
}

const BULKSMSBD_ERRORS: Record<number, string> = {
  1001: "invalid number",
  1002: "sender ID incorrect or disabled",
  1003: "required fields missing",
  1005: "internal error at BulkSMSBD",
  1006: "balance validity expired",
  1007: "insufficient balance",
  1011: "user ID not found",
  1012: "masking SMS must be in Bengali",
  1013: "sender ID has no gateway for this API key",
  1031: "account not verified yet",
  1032: "server IP is not whitelisted (turn IP whitelisting off for Vercel)",
};

/**
 * BulkSMSBD (bulksmsbd.net). Non-masking sender IDs work as soon as the
 * account is verified; masking needs operator approval and Bengali text.
 * Success is response_code 202. The API key never appears in logs.
 */
export async function sendWithBulkSmsBd(
  message: SmsMessage,
  fetchImpl: typeof fetch = fetch,
): Promise<void> {
  const apiKey = process.env.BULKSMSBD_API_KEY?.trim();
  const senderId = process.env.BULKSMSBD_SENDER_ID?.trim();
  if (!apiKey || !senderId) {
    throw new Error("BULKSMSBD_API_KEY and BULKSMSBD_SENDER_ID must both be set.");
  }

  const body = new URLSearchParams({
    api_key: apiKey,
    type: "text",
    number: toBdInternational(message.to),
    senderid: senderId,
    message: message.text,
  });

  const response = await fetchImpl("https://bulksmsbd.net/api/smsapi", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
    signal: AbortSignal.timeout(15_000),
  });

  const raw = await response.text();
  let code: number | undefined;
  try {
    const parsed = JSON.parse(raw) as { response_code?: number | string };
    code = Number(parsed.response_code);
  } catch {
    code = undefined;
  }

  if (!response.ok || code !== 202) {
    const reason = (code && BULKSMSBD_ERRORS[code]) || "unexpected response";
    logger.warn("BulkSMSBD rejected an SMS", { status: response.status, code, reason });
    throw new Error(`BulkSMSBD rejected the SMS (${code ?? response.status}: ${reason}).`);
  }
}

export async function sendSms(message: SmsMessage): Promise<void> {
  const provider = getSmsProviderName();
  if (provider === "console") return sendWithConsole(message);
  if (provider === "bulksmsbd") return sendWithBulkSmsBd(message);
  throw new Error(`SMS provider ${provider} is not implemented.`);
}
