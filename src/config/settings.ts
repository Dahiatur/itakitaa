import { COHORT_RULES, SETTING_COHORT_MAX_SEATS } from "@/config/cohorts";
import { COHORT_COMMISSION_PERCENT, COMMISSION_PERCENT } from "@/config/payments";

/**
 * Admin settings centre (D059). Every setting the team can change without a
 * code release is listed here. The code owns each key's default and allowed
 * range; a stored value that falls outside the range is ignored and the
 * default is used instead.
 *
 * Secrets (bKash keys, SMS API key, database URL) never live here. They stay
 * in the hosting environment.
 */

export const SETTING_COMMISSION_ONE_ON_ONE = "commission.oneOnOnePercent";
export const SETTING_COMMISSION_COHORT = "commission.cohortPercent";
export const SETTING_SAMPLE_CONTENT = "features.sampleContent";
export const SETTING_PHONE_VERIFICATION = "features.phoneVerification";

export type SettingKey =
  | typeof SETTING_COHORT_MAX_SEATS
  | typeof SETTING_COMMISSION_ONE_ON_ONE
  | typeof SETTING_COMMISSION_COHORT
  | typeof SETTING_SAMPLE_CONTENT
  | typeof SETTING_PHONE_VERIFICATION;

export type SettingGroup = "pricing" | "classes" | "features";

type BaseDefinition = {
  key: SettingKey;
  group: SettingGroup;
  label: string;
  /** One line on what the setting changes, shown under the control. */
  help: string;
  /** Asks the admin to confirm again before saving. */
  sensitive?: boolean;
};

export type IntSettingDefinition = BaseDefinition & {
  kind: "int";
  min: number;
  max: number;
  unit: "%" | "seats";
  defaultValue: number;
};

export type BoolSettingDefinition = BaseDefinition & {
  kind: "bool";
  /** Default when nothing is stored; may come from the environment. */
  defaultValue: (env: NodeJS.ProcessEnv) => boolean;
  onLabel: string;
  offLabel: string;
};

export type SettingDefinition = IntSettingDefinition | BoolSettingDefinition;

export const SETTING_DEFINITIONS: readonly SettingDefinition[] = [
  {
    key: SETTING_COMMISSION_ONE_ON_ONE,
    group: "pricing",
    kind: "int",
    label: "1-on-1 commission",
    help: "The share of each 1-on-1 session fee itakitaa keeps. Bookings made before a change keep the rate they were booked at.",
    min: 5,
    max: 40,
    unit: "%",
    defaultValue: COMMISSION_PERCENT,
    sensitive: true,
  },
  {
    key: SETTING_COMMISSION_COHORT,
    group: "pricing",
    kind: "int",
    label: "Group class commission",
    help: "The share of each group class seat itakitaa keeps. Classes published before a change keep the rate they were published with.",
    min: 5,
    max: 40,
    unit: "%",
    defaultValue: COHORT_COMMISSION_PERCENT,
    sensitive: true,
  },
  {
    key: SETTING_COHORT_MAX_SEATS,
    group: "classes",
    kind: "int",
    label: "Maximum seats per group class",
    help: "Applies to classes published from now on. Existing classes keep their seats.",
    min: COHORT_RULES.maxSeatsFloor,
    max: COHORT_RULES.maxSeatsCeiling,
    unit: "seats",
    defaultValue: COHORT_RULES.defaultMaxSeats,
  },
  {
    key: SETTING_SAMPLE_CONTENT,
    group: "features",
    kind: "bool",
    label: "Sample tutors and classes",
    help: "Shows labelled sample tutors, courses, classes and reviews on public pages instead of real ones. Turn this off before launch.",
    defaultValue: (env) => env.SAMPLE_CONTENT === "on",
    onLabel: "Showing samples",
    offLabel: "Showing real data",
    sensitive: true,
  },
  {
    key: SETTING_PHONE_VERIFICATION,
    group: "features",
    kind: "bool",
    label: "SMS login codes for students",
    help: "Students confirm their phone with an SMS code at signup and each login. Needs a real SMS provider.",
    defaultValue: (env) =>
      (env.PHONE_VERIFICATION || "off").toLowerCase() === "signup_and_login",
    onLabel: "On",
    offLabel: "Off",
    sensitive: true,
  },
];

export const SETTING_GROUPS: ReadonlyArray<{
  id: SettingGroup;
  label: string;
  description: string;
}> = [
  {
    id: "pricing",
    label: "Prices and commission",
    description: "What itakitaa keeps from each booking.",
  },
  {
    id: "classes",
    label: "Group classes",
    description: "Limits for classes tutors publish.",
  },
  {
    id: "features",
    label: "Features",
    description: "Switches that change what students and tutors see.",
  },
];

export function getSettingDefinition(key: string): SettingDefinition | null {
  return SETTING_DEFINITIONS.find((definition) => definition.key === key) ?? null;
}

/** A change needs a short reason so the audit log explains itself. */
export const SETTING_REASON_MIN_LENGTH = 3;
export const SETTING_REASON_MAX_LENGTH = 300;

/** How many past changes the settings centre shows per setting. */
export const SETTING_HISTORY_LIMIT = 10;
