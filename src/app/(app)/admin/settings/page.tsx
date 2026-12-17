import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import {
  AdminSettingControl,
  type SettingControlDefinition,
  type SettingHistoryItem,
} from "@/components/admin/AdminSettingControl";
import { AdminPageHeader } from "@/components/admin/shell/AdminPageHeader";
import { Badge } from "@/components/kit/Badge";
import { COHORT_RULES } from "@/config/cohorts";
import {
  PAYMENT_REVIEW_HOURS,
  STUDENT_CANCELLATION_LADDER,
  TUTOR_NO_SHOW_GOODWILL_BDT,
} from "@/config/payments";
import {
  SETTING_DEFINITIONS,
  SETTING_GROUPS,
  SETTING_SAMPLE_CONTENT,
  type SettingDefinition,
} from "@/config/settings";
import { adminCan } from "@/lib/admin-permissions";
import { getCurrentUser } from "@/lib/current-user";
import { isProductionDeployment } from "@/lib/env";
import { evaluateLaunchReadiness } from "@/lib/launch-readiness";
import { prisma } from "@/lib/db";
import {
  defaultSettingValue,
  listSettingHistory,
  resolvePlatformSettings,
  validStoredValue,
} from "@/server/services/settings-service";

export const metadata: Metadata = { title: "Settings", robots: { index: false } };
export const dynamic = "force-dynamic";

const dateTime = new Intl.DateTimeFormat("en-BD", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

function toControl(definition: SettingDefinition): SettingControlDefinition {
  if (definition.kind !== "int" && definition.kind !== "bool") {
    throw new Error(`${definition.key} belongs on the Design page`);
  }
  return definition.kind === "int"
    ? {
        key: definition.key,
        kind: "int",
        label: definition.label,
        help: definition.help,
        sensitive: Boolean(definition.sensitive),
        min: definition.min,
        max: definition.max,
        unit: definition.unit,
      }
    : {
        key: definition.key,
        kind: "bool",
        label: definition.label,
        help: definition.help,
        sensitive: Boolean(definition.sensitive),
        onLabel: definition.onLabel,
        offLabel: definition.offLabel,
      };
}

const tierLabel: Record<string, string> = {
  STUDENT_EARLY: "24 hours or more before",
  STUDENT_4_24H: "4 to 24 hours before",
  STUDENT_1_4H: "1 to 4 hours before",
  STUDENT_LATE: "Under 1 hour before",
};

const SETTINGS_PAGE_GROUPS = SETTING_GROUPS.filter((group) => group.page === "settings");

export default async function AdminSettingsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?callbackUrl=/admin/settings");
  if (!adminCan(user, "settings.manage")) notFound();

  const [rows, history] = await Promise.all([
    prisma.platformSetting.findMany({
      where: { key: { in: SETTING_DEFINITIONS.map((definition) => definition.key) } },
      select: { key: true, value: true },
    }),
    listSettingHistory(),
  ]);
  const settings = resolvePlatformSettings(rows);
  const stored = new Map(rows.map((row) => [row.key, row.value]));
  const production = isProductionDeployment();
  const launch = evaluateLaunchReadiness(process.env, { production });

  const valueOf: Record<string, number | boolean> = {
    "commission.oneOnOnePercent": settings.commissionOneOnOnePercent,
    "commission.cohortPercent": settings.commissionCohortPercent,
    "cohort.maxSeats": settings.cohortMaxSeats,
    "features.sampleContent": settings.sampleContent,
    "features.phoneVerification": settings.phoneVerification,
    "features.smsReminders": settings.smsReminders,
    "referral.on": settings.referralsOn,
    "referral.friendDiscount": settings.referralFriendDiscount,
    "referral.referrerReward": settings.referralReward,
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <AdminPageHeader
        title="Settings"
        description="Rules the team can change without a code release. Every change needs a reason, goes live at once, and is written to the audit log."
      />

      <nav aria-label="Settings sections" className="flex flex-wrap gap-2">
        {[...SETTINGS_PAGE_GROUPS.map((group) => ({ id: group.id, label: group.label })),
          { id: "fixed", label: "Policy rules" },
          { id: "launch", label: "Launch check" }].map((item) => (
          <a
            key={item.id}
            href={`#${item.id}`}
            className="rounded-full border border-rule px-3 py-1.5 text-sm font-semibold text-ink transition-colors hover:border-ballpoint hover:text-ballpoint"
          >
            {item.label}
          </a>
        ))}
      </nav>

      {SETTINGS_PAGE_GROUPS.map((group) => {
        const definitions = SETTING_DEFINITIONS.filter((definition) => definition.group === group.id);
        return (
          <section key={group.id} id={group.id} className="scroll-mt-24">
            <h2 className="font-display text-xl font-bold">{group.label}</h2>
            <p className="text-sm text-muted">{group.description}</p>
            <div className="card mt-3 divide-y divide-rule">
              {definitions.map((definition) => {
                const value = valueOf[definition.key];
                if (value === undefined) return null;
                const items: SettingHistoryItem[] = (history[definition.key] ?? []).map((entry) => ({
                  id: entry.id,
                  previous: typeof entry.previous === "string" ? null : entry.previous,
                  next: typeof entry.next === "string" ? null : entry.next,
                  reason: entry.reason,
                  actorName: entry.actorName,
                  when: dateTime.format(entry.createdAt),
                }));
                const warning =
                  definition.key === SETTING_SAMPLE_CONTENT && value === true && production
                    ? "Sample content is on in production. Real tutors, classes and reviews are hidden from the public until you turn it off."
                    : null;
                return (
                  <AdminSettingControl
                    key={definition.key}
                    definition={toControl(definition)}
                    value={value}
                    isDefault={validStoredValue(definition, stored.get(definition.key)) === null}
                    defaultValue={defaultSettingValue(definition) as number | boolean}
                    history={items}
                    warning={warning}
                  />
                );
              })}
            </div>
          </section>
        );
      })}

      <section id="fixed" className="scroll-mt-24">
        <h2 className="font-display text-xl font-bold">Policy rules</h2>
        <p className="max-w-2xl text-sm text-muted">
          These numbers are quoted word for word in the published Terms and Refund
          Policy, so they change together with the policy text in a code update.
        </p>
        <div className="card mt-3 divide-y divide-rule text-sm">
          <div className="p-4 sm:p-5">
            <h3 className="font-semibold">Student cancellation refunds</h3>
            <table className="mt-2 w-full text-left">
              <thead className="text-xs text-muted">
                <tr>
                  <th className="py-1 font-semibold">Cancelled</th>
                  <th className="py-1 font-semibold">Student gets back</th>
                  <th className="py-1 font-semibold">Tutor gets</th>
                </tr>
              </thead>
              <tbody className="tabular-nums">
                {STUDENT_CANCELLATION_LADDER.map((terms) => (
                  <tr key={terms.key} className="border-t border-rule">
                    <td className="py-1.5">{tierLabel[terms.key] ?? terms.key}</td>
                    <td className="py-1.5">{terms.refundPercent}%</td>
                    <td className="py-1.5">{terms.tutorCompPercent}% of the fee</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <dl className="grid gap-x-6 gap-y-3 p-4 sm:grid-cols-2 sm:p-5">
            {[
              ["Student absent, tutor present", "No refund. The tutor is paid in full."],
              ["Tutor absent", `Full refund plus ৳${TUTOR_NO_SHOW_GOODWILL_BDT} goodwill, or a new time.`],
              ["Payment review time", `${PAYMENT_REVIEW_HOURS} hours`],
              ["Seats a group class needs to run", `${COHORT_RULES.baseSeats}, paid ${COHORT_RULES.fillDeadlineHours} hours before the start`],
              ["Price rise per extra seat", `${COHORT_RULES.priceStepPercent}% of the base price, rounded up to ৳${COHORT_RULES.priceStepRoundTo}`],
            ].map(([term, detail]) => (
              <div key={term}>
                <dt className="text-xs font-semibold uppercase tracking-wide text-muted">{term}</dt>
                <dd className="mt-0.5">{detail}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section id="launch" className="scroll-mt-24">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-display text-xl font-bold">Launch check</h2>
          <Badge tone={launch.failures > 0 ? "warning" : launch.warnings > 0 ? "highlight" : "brand"}>
            {launch.failures > 0
              ? `${launch.failures} to fix`
              : launch.warnings > 0
                ? `${launch.warnings} to review`
                : "All set"}
          </Badge>
        </div>
        <p className="max-w-2xl text-sm text-muted">
          Hosting configuration for this deployment. Secret values are never shown, only
          whether they are set.
        </p>
        <ul className="card mt-3 divide-y divide-rule text-sm">
          {launch.checks.map((check) => (
            <li key={check.id} className="flex items-start gap-3 px-4 py-2.5">
              <span
                aria-hidden
                className={
                  check.status === "pass"
                    ? "mt-1.5 size-2 shrink-0 rounded-full bg-ballpoint"
                    : check.status === "warn"
                      ? "mt-1.5 size-2 shrink-0 rounded-full bg-highlighter-ink"
                      : "mt-1.5 size-2 shrink-0 rounded-full bg-margin"
                }
              />
              <div className="min-w-0">
                <p className="font-semibold">
                  {check.label}
                  <span className="sr-only">
                    {check.status === "pass" ? " (ok)" : check.status === "warn" ? " (review)" : " (fix)"}
                  </span>
                </p>
                {check.status !== "pass" ? <p className="text-xs text-muted">{check.detail}</p> : null}
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
