import { mkdir, writeFile } from "fs/promises";
import path from "path";
import nodemailer, { type Transporter } from "nodemailer";
import {
  getAppUrl,
  getEmailFrom,
  getEmailProviderName,
  getSmtpConfig,
  isProduction,
} from "@/lib/env";
import { logger } from "@/lib/logger";
import { applyEmailTheme, emailTheme, type EmailTheme } from "@/lib/email/theme";
import { DEFAULT_THEME } from "@/lib/theme";
import { readPlatformSettings } from "@/server/services/settings-service";

export type EmailMessage = {
  to: string;
  subject: string;
  html: string;
  text: string;
  dedupeKey?: string;
};

async function sendWithConsole(message: EmailMessage): Promise<void> {
  if (isProduction) {
    throw new Error("Console email provider must never run in production.");
  }

  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const dir = path.join(process.cwd(), ".emails");
  const file = path.join(
    dir,
    `${stamp}-${message.to.replace(/[^a-z0-9@.-]/gi, "_")}.html`,
  );

  try {
    await mkdir(dir, { recursive: true });
    await writeFile(file, message.html, "utf8");
  } catch (error) {
    logger.warn("Could not save dev email to disk", { error: String(error) });
  }

  console.log("\n================ itakitaa email ================");
  console.log(`To:      ${message.to}`);
  console.log(`Subject: ${message.subject}`);
  console.log(message.text);
  console.log(`Saved:   ${file}`);
  console.log("================================================\n");
}

async function sendWithResend(message: EmailMessage): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    throw new Error("RESEND_API_KEY is missing.");
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: getEmailFrom(),
      to: [message.to],
      subject: message.subject,
      html: message.html,
      text: message.text,
    }),
    signal: AbortSignal.timeout(15_000),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Resend rejected the email (${response.status}): ${body}`);
  }
}

let smtpTransport: Transporter | null = null;

function getSmtpTransport(): Transporter {
  if (smtpTransport) return smtpTransport;
  const config = getSmtpConfig();
  smtpTransport = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.port === 465,
    auth: { user: config.user, pass: config.pass },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
  });
  return smtpTransport;
}

/**
 * Gmail rewrites the sender to the signed-in account anyway, so when EMAIL_FROM
 * is on another domain we keep its display name and send from SMTP_USER.
 */
export function smtpFromAddress(emailFrom: string, smtpUser: string): string {
  const address = emailFrom.match(/[^\s<>"]+@[^\s<>"]+/)?.[0]?.toLowerCase();
  if (address === smtpUser.toLowerCase()) return emailFrom;
  const name = emailFrom.replace(/<[^>]*>/, "").replace(/"/g, "").trim();
  const safeName = name && !name.includes("@") ? name : "itakitaa";
  return `"${safeName}" <${smtpUser}>`;
}

async function sendWithSmtp(message: EmailMessage): Promise<void> {
  const config = getSmtpConfig();
  await getSmtpTransport().sendMail({
    from: smtpFromAddress(getEmailFrom(), config.user),
    to: message.to,
    subject: message.subject,
    html: message.html,
    text: message.text,
  });
}

/** The published design for emails; the default look if settings can't be read. */
async function currentEmailTheme(): Promise<EmailTheme> {
  try {
    const { design } = await readPlatformSettings();
    return emailTheme(design, getAppUrl());
  } catch (error) {
    logger.warn("Could not read design settings for email", { error: String(error) });
    return emailTheme(DEFAULT_THEME, getAppUrl());
  }
}

export async function sendEmail(input: EmailMessage): Promise<void> {
  const provider = getEmailProviderName();
  const message = { ...input, html: applyEmailTheme(input.html, await currentEmailTheme()) };
  if (provider === "console") {
    await sendWithConsole(message);
    return;
  }
  if (provider === "smtp") {
    await sendWithSmtp(message);
    return;
  }
  await sendWithResend(message);
}
