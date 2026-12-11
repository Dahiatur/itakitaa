import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import {
  DesignEditor,
  type DesignFieldSpec,
  type DesignFieldValue,
} from "@/components/admin/design/DesignEditor";
import { AdminPageHeader } from "@/components/admin/shell/AdminPageHeader";
import {
  DESIGN_KEYS,
  SETTING_GROUPS,
  definitionsForPage,
  type DesignField,
  type SettingDefinition,
} from "@/config/settings";
import { adminCan } from "@/lib/admin-permissions";
import { getCurrentUser } from "@/lib/current-user";
import {
  defaultSettingValue,
  listSettingHistory,
  readPlatformSettings,
} from "@/server/services/settings-service";

export const metadata: Metadata = { title: "Design", robots: { index: false } };
export const dynamic = "force-dynamic";

const dateTime = new Intl.DateTimeFormat("en-BD", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

const FIELD_BY_KEY = new Map<string, DesignField>(
  (Object.keys(DESIGN_KEYS) as DesignField[]).map((field) => [DESIGN_KEYS[field], field]),
);

function toSpec(definition: SettingDefinition): DesignFieldSpec {
  const field = FIELD_BY_KEY.get(definition.key);
  if (!field) throw new Error(`${definition.key} is not a design setting`);
  const base = {
    key: definition.key,
    field,
    group: definition.group,
    label: definition.label,
    help: definition.help,
    defaultValue: defaultSettingValue(definition) as DesignFieldValue,
  };
  switch (definition.kind) {
    case "color":
      return { ...base, kind: "color", presets: [...definition.presets] };
    case "choice":
      return { ...base, kind: "choice", options: [...definition.options] };
    case "text":
      return {
        ...base,
        kind: "text",
        maxLength: definition.maxLength,
        placeholder: definition.placeholder,
        format: definition.format,
      };
    case "bool":
      return { ...base, kind: "bool", onLabel: definition.onLabel, offLabel: definition.offLabel };
    case "int":
      throw new Error(`${definition.key}: number settings belong on the Settings page`);
  }
}

function show(value: unknown): string {
  if (typeof value === "boolean") return value ? "on" : "off";
  if (value === "" || value === null || value === undefined) return "empty";
  return String(value);
}

export default async function AdminDesignPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?callbackUrl=/admin/design");
  if (!adminCan(user, "design.manage")) notFound();

  const [settings, history] = await Promise.all([readPlatformSettings(), listSettingHistory()]);
  const definitions = definitionsForPage("design");
  const groups = SETTING_GROUPS.filter((group) => group.page === "design").map((group) => ({
    id: group.id,
    label: group.label,
    description: group.description,
  }));
  const fields = definitions.map(toSpec);
  const values = settings.design as unknown as Record<string, DesignFieldValue>;
  const labels = new Map(definitions.map((definition) => [definition.key, definition.label]));
  const recent = definitions
    .flatMap((definition) => history[definition.key] ?? [])
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .slice(0, 10);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <AdminPageHeader
        title="Design"
        description="Colours, corners, the announcement bar and the home page. Changes show in the preview first; Publish puts them live for everyone and records them in the audit log."
      />

      <DesignEditor groups={groups} fields={fields} values={values} />

      <section aria-labelledby="design-history" className="pb-24">
        <h2 id="design-history" className="font-display text-xl font-bold">
          Recent design changes
        </h2>
        {recent.length === 0 ? (
          <p className="card mt-3 p-4 text-sm text-muted">
            The site is using the original design. Nothing has been changed here yet.
          </p>
        ) : (
          <ol className="card mt-3 divide-y divide-rule">
            {recent.map((entry) => (
              <li key={entry.id} className="px-4 py-2.5 text-sm">
                <p>
                  <span className="font-semibold">{labels.get(entry.key as never) ?? entry.key}</span>
                  <span className="text-muted">: {show(entry.previous)} → </span>
                  <span className="font-semibold">{show(entry.next)}</span>
                </p>
                <p className="text-xs text-muted">
                  {dateTime.format(entry.createdAt)}
                  {entry.actorName ? ` · ${entry.actorName}` : ""}
                  {entry.reason ? ` · “${entry.reason}”` : ""}
                </p>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
