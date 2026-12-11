import { z } from "zod";
import {
  SETTING_REASON_MAX_LENGTH,
  SETTING_REASON_MIN_LENGTH,
} from "@/config/settings";

/**
 * One settings change (D057). The value is checked against the setting's own
 * range in the service, because each key has different rules.
 */
export const updateSettingSchema = z.object({
  key: z.string().trim().min(1, "Choose a setting.").max(80),
  value: z.union([z.number(), z.boolean(), z.string().max(20)]),
  reason: z
    .string({ error: "Add a short reason so the team knows why this changed." })
    .trim()
    .min(SETTING_REASON_MIN_LENGTH, "Add a short reason so the team knows why this changed.")
    .max(
      SETTING_REASON_MAX_LENGTH,
      `Please keep the reason under ${SETTING_REASON_MAX_LENGTH} characters.`,
    ),
});

export type UpdateSettingInput = z.infer<typeof updateSettingSchema>;
