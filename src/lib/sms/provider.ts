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

export async function sendSms(message: SmsMessage): Promise<void> {
  const provider = getSmsProviderName();
  if (provider === "console") return sendWithConsole(message);
  throw new Error(`SMS provider ${provider} is not implemented.`);
}
