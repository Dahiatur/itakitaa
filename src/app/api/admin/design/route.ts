import { z } from "zod";
import {
  assertSameOrigin,
  handleApiError,
  jsonOk,
  readJson,
} from "@/lib/api";
import { requireAdminPermission } from "@/lib/admin-permissions";
import { updateSettingSchema } from "@/lib/validation/settings";
import { updatePlatformSettings } from "@/server/services/settings-service";
import { clearPlatformSettingsCache } from "@/server/settings-cache";

export const dynamic = "force-dynamic";

const saveDesignSchema = z.object({
  values: z.record(z.string().max(80), z.union([z.string().max(400), z.boolean(), z.number()])),
  reason: updateSettingSchema.shape.reason,
});

/** Save the Design page (D060): every changed value in one transaction. */
export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const admin = await requireAdminPermission("design.manage");
    const input = saveDesignSchema.parse(await readJson(request));
    const results = await updatePlatformSettings({
      adminId: admin.id,
      values: input.values,
      reason: input.reason,
      page: "design",
    });
    const changed = results.filter((result) => result.changed).length;
    if (changed > 0) clearPlatformSettingsCache();
    return jsonOk({
      changed,
      message:
        changed === 0
          ? "Nothing changed."
          : `Published ${changed} ${changed === 1 ? "change" : "changes"}. The site shows them now.`,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
