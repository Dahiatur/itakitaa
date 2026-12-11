import {
  assertSameOrigin,
  handleApiError,
  jsonOk,
  readJson,
} from "@/lib/api";
import { requireAdminPermission } from "@/lib/admin-permissions";
import { updateSettingSchema } from "@/lib/validation/settings";
import { updatePlatformSetting } from "@/server/services/settings-service";
import { clearPlatformSettingsCache } from "@/server/settings-cache";

export const dynamic = "force-dynamic";

/** Change one platform setting from the settings centre (D057). */
export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const admin = await requireAdminPermission("settings.manage");
    const input = updateSettingSchema.parse(await readJson(request));
    const result = await updatePlatformSetting({
      adminId: admin.id,
      key: input.key,
      value: input.value,
      reason: input.reason,
    });
    if (result.changed) clearPlatformSettingsCache();
    return jsonOk({
      ...result,
      message: result.changed ? "Saved. The change is live." : "Nothing changed.",
    });
  } catch (error) {
    return handleApiError(error);
  }
}
