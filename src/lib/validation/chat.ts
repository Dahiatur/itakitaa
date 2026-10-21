import { z } from "zod";
import {
  CHAT_MESSAGE_MAX_LENGTH,
  CHAT_REPORT_MAX_LENGTH,
  chatReportCategories,
} from "@/config/chat";

export const chatMessageSchema = z.object({
  content: z
    .string({ required_error: "Write a message first." })
    .trim()
    .min(1, "Write a message first.")
    .max(
      CHAT_MESSAGE_MAX_LENGTH,
      `Keep it under ${CHAT_MESSAGE_MAX_LENGTH} characters.`,
    ),
});

export const chatReportSchema = z.object({
  category: z.enum(chatReportCategories, {
    required_error: "Choose what happened.",
  }),
  details: z
    .string()
    .trim()
    .max(
      CHAT_REPORT_MAX_LENGTH,
      `Keep the note under ${CHAT_REPORT_MAX_LENGTH} characters.`,
    )
    .optional()
    .default(""),
});
