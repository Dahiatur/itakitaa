import { COHORT_RULES, SETTING_COHORT_MAX_SEATS } from "@/config/cohorts";
import { COHORT_COMMISSION_PERCENT, COMMISSION_PERCENT } from "@/config/payments";
import {
  DEFAULT_FRIEND_DISCOUNT,
  DEFAULT_REFERRER_REWARD,
  REFERRAL_AMOUNT_RANGE,
} from "@/config/referrals";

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
export const SETTING_SMS_REMINDERS = "features.smsReminders";
/** Referral programme (D070). */
export const SETTING_REFERRALS_ON = "referral.on";
export const SETTING_REFERRAL_FRIEND_DISCOUNT = "referral.friendDiscount";
export const SETTING_REFERRAL_REWARD = "referral.referrerReward";

/** Design section keys (D060). */
export const DESIGN_KEYS = {
  brandColor: "design.brandColor",
  highlightColor: "design.highlightColor",
  bandColor: "design.bandColor",
  cornerStyle: "design.cornerStyle",
  announcementOn: "design.announcementOn",
  announcementText: "design.announcementText",
  announcementLink: "design.announcementLink",
  announcementTone: "design.announcementTone",
  heroHeadline: "design.heroHeadline",
  heroHighlight: "design.heroHighlight",
  heroSubheading: "design.heroSubheading",
  homeClasses: "design.home.classes",
  homeCourses: "design.home.courses",
  homeReviews: "design.home.reviews",
  homeHowItWorks: "design.home.howItWorks",
  homeMoneySafety: "design.home.moneySafety",
  homeParents: "design.home.parents",
  homeTutorCta: "design.home.tutorCta",
  homeFaq: "design.home.faq",
  homeLastCall: "design.home.lastCall",
} as const;

export type DesignField = keyof typeof DESIGN_KEYS;
export type DesignKey = (typeof DESIGN_KEYS)[DesignField];

export type SettingKey =
  | typeof SETTING_COHORT_MAX_SEATS
  | typeof SETTING_COMMISSION_ONE_ON_ONE
  | typeof SETTING_COMMISSION_COHORT
  | typeof SETTING_SAMPLE_CONTENT
  | typeof SETTING_PHONE_VERIFICATION
  | typeof SETTING_SMS_REMINDERS
  | typeof SETTING_REFERRALS_ON
  | typeof SETTING_REFERRAL_FRIEND_DISCOUNT
  | typeof SETTING_REFERRAL_REWARD
  | DesignKey;

export type SettingGroup =
  | "pricing"
  | "classes"
  | "features"
  | "referrals"
  | "colors"
  | "announcement"
  | "hero"
  | "homeSections";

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
  unit: "%" | "seats" | "taka";
  defaultValue: number;
};

export type BoolSettingDefinition = BaseDefinition & {
  kind: "bool";
  /** Default when nothing is stored; may come from the environment. */
  defaultValue: (env: NodeJS.ProcessEnv) => boolean;
  onLabel: string;
  offLabel: string;
};

export type ColorSettingDefinition = BaseDefinition & {
  kind: "color";
  defaultValue: string;
  /** Named swatches offered next to the custom picker. */
  presets: ReadonlyArray<{ label: string; value: string }>;
};

export type ChoiceSettingDefinition = BaseDefinition & {
  kind: "choice";
  defaultValue: string;
  options: ReadonlyArray<{ value: string; label: string }>;
};

export type TextSettingDefinition = BaseDefinition & {
  kind: "text";
  /** Empty means "use the built-in text". */
  defaultValue: "";
  maxLength: number;
  /** A site path ("/classes") or an https link. */
  format?: "link";
  placeholder?: string;
};

export type SettingDefinition =
  | IntSettingDefinition
  | BoolSettingDefinition
  | ColorSettingDefinition
  | ChoiceSettingDefinition
  | TextSettingDefinition;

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
  {
    key: SETTING_SMS_REMINDERS,
    group: "features",
    kind: "bool",
    label: "SMS class reminders",
    help: "Texts students and tutors about two hours before each class, on top of the email reminders. Needs a real SMS provider; each text costs about ৳0.35.",
    defaultValue: (env) => (env.SMS_REMINDERS || "off").toLowerCase() === "on",
    onLabel: "On",
    offLabel: "Off",
    sensitive: true,
  },
  {
    key: SETTING_REFERRALS_ON,
    group: "referrals",
    kind: "bool",
    label: "Invite a friend",
    help: "Students share a personal code. The friend gets money off their first session, and the inviter gets the same off their next one after the friend finishes a paid session.",
    defaultValue: () => true,
    onLabel: "On",
    offLabel: "Off",
    sensitive: true,
  },
  {
    key: SETTING_REFERRAL_FRIEND_DISCOUNT,
    group: "referrals",
    kind: "int",
    label: "Friend's first-session discount",
    help: "Taken off the friend's first session. itakitaa pays for it; the tutor is still paid in full. Never more than half the session price. Applies to friends who sign up from now on.",
    min: REFERRAL_AMOUNT_RANGE.min,
    max: REFERRAL_AMOUNT_RANGE.max,
    unit: "taka",
    defaultValue: DEFAULT_FRIEND_DISCOUNT,
    sensitive: true,
  },
  {
    key: SETTING_REFERRAL_REWARD,
    group: "referrals",
    kind: "int",
    label: "Inviter's reward",
    help: "Taken off the inviter's next session once the friend has paid for and finished one. Applies to friends who sign up from now on.",
    min: REFERRAL_AMOUNT_RANGE.min,
    max: REFERRAL_AMOUNT_RANGE.max,
    unit: "taka",
    defaultValue: DEFAULT_REFERRER_REWARD,
    sensitive: true,
  },
  ...designDefinitions(),
];

function homeSection(
  key: DesignKey,
  label: string,
  help: string,
): BoolSettingDefinition {
  return {
    key,
    group: "homeSections",
    kind: "bool",
    label,
    help,
    defaultValue: () => true,
    onLabel: "Shown",
    offLabel: "Hidden",
  };
}

function designDefinitions(): SettingDefinition[] {
  return [
    {
      key: DESIGN_KEYS.brandColor,
      group: "colors",
      kind: "color",
      label: "Brand colour",
      help: "Buttons, links, the logo and active states. Hover and tint shades are worked out from it.",
      defaultValue: "#2337c6",
      presets: [
        { label: "Ballpoint blue", value: "#2337c6" },
        { label: "Royal", value: "#1d4ed8" },
        { label: "Indigo", value: "#4338ca" },
        { label: "Ocean", value: "#0f5e9c" },
        { label: "Teal", value: "#0f766e" },
        { label: "Forest", value: "#166534" },
        { label: "Plum", value: "#7e22ce" },
        { label: "Maroon", value: "#9f1239" },
      ],
    },
    {
      key: DESIGN_KEYS.highlightColor,
      group: "colors",
      kind: "color",
      label: "Highlighter colour",
      help: "The marker swipe behind key words and small accents. Dark text sits on it, so it must stay light.",
      defaultValue: "#ddf54a",
      presets: [
        { label: "Highlighter lime", value: "#ddf54a" },
        { label: "Sunny yellow", value: "#fde047" },
        { label: "Mint", value: "#86efac" },
        { label: "Sky", value: "#7dd3fc" },
        { label: "Peach", value: "#fdba74" },
        { label: "Pink", value: "#f9a8d4" },
      ],
    },
    {
      key: DESIGN_KEYS.bandColor,
      group: "colors",
      kind: "color",
      label: "Dark band colour",
      help: "The blueprint-grid bands on the home page (group classes, tutor sign-up). White text sits on it.",
      defaultValue: "#12307f",
      presets: [
        { label: "Blueprint", value: "#12307f" },
        { label: "Navy", value: "#172554" },
        { label: "Deep teal", value: "#134e4a" },
        { label: "Graphite", value: "#1f2937" },
        { label: "Aubergine", value: "#3b0764" },
      ],
    },
    {
      key: DESIGN_KEYS.cornerStyle,
      group: "colors",
      kind: "choice",
      label: "Corners",
      help: "How rounded cards, buttons and inputs are.",
      defaultValue: "soft",
      options: [
        { value: "sharp", label: "Sharp" },
        { value: "soft", label: "Soft" },
        { value: "round", label: "Round" },
      ],
    },
    {
      key: DESIGN_KEYS.announcementOn,
      group: "announcement",
      kind: "bool",
      label: "Announcement bar",
      help: "A thin bar above the header on every page, for exam-season offers or notices.",
      defaultValue: () => false,
      onLabel: "On",
      offLabel: "Off",
    },
    {
      key: DESIGN_KEYS.announcementText,
      group: "announcement",
      kind: "text",
      label: "Message",
      help: "One short line.",
      defaultValue: "",
      maxLength: 140,
      placeholder: "Group classes for CSE midterms are open. Seats are limited.",
    },
    {
      key: DESIGN_KEYS.announcementLink,
      group: "announcement",
      kind: "text",
      label: "Link (optional)",
      help: "A page on the site such as /classes, or a full https:// link.",
      defaultValue: "",
      maxLength: 200,
      format: "link",
      placeholder: "/classes",
    },
    {
      key: DESIGN_KEYS.announcementTone,
      group: "announcement",
      kind: "choice",
      label: "Style",
      help: "The bar's colour.",
      defaultValue: "brand",
      options: [
        { value: "brand", label: "Brand" },
        { value: "ink", label: "Dark" },
        { value: "highlight", label: "Highlighter" },
      ],
    },
    {
      key: DESIGN_KEYS.heroHeadline,
      group: "hero",
      kind: "text",
      label: "Headline",
      help: "Leave empty to keep the built-in headline.",
      defaultValue: "",
      maxLength: 80,
      placeholder: "Stuck on a course? Learn it from a senior who",
    },
    {
      key: DESIGN_KEYS.heroHighlight,
      group: "hero",
      kind: "text",
      label: "Highlighted ending",
      help: "Shown after the headline with the highlighter swipe. Leave empty for none.",
      defaultValue: "",
      maxLength: 40,
      placeholder: "already passed it.",
    },
    {
      key: DESIGN_KEYS.heroSubheading,
      group: "hero",
      kind: "text",
      label: "Subheading",
      help: "Leave empty to keep the built-in line.",
      defaultValue: "",
      maxLength: 220,
      placeholder:
        "Learn from verified university seniors, one-on-one or in small groups on Google Meet.",
    },
    homeSection(DESIGN_KEYS.homeClasses, "Open group classes", "The blueprint band with classes students can join."),
    homeSection(DESIGN_KEYS.homeCourses, "Browse by course", "The course showcase carousel."),
    homeSection(DESIGN_KEYS.homeReviews, "Reviews", "Student reviews, once there are a few."),
    homeSection(DESIGN_KEYS.homeHowItWorks, "How it works", "The three steps."),
    homeSection(DESIGN_KEYS.homeMoneySafety, "Money safety", "How bKash payments and refunds work."),
    homeSection(DESIGN_KEYS.homeParents, "For parents", "The short note for parents."),
    homeSection(DESIGN_KEYS.homeTutorCta, "Become a tutor", "The tutor sign-up band and earnings calculator."),
    homeSection(DESIGN_KEYS.homeFaq, "Questions", "The FAQ list."),
    homeSection(DESIGN_KEYS.homeLastCall, "Closing search", "The search box at the bottom of the page."),
  ];
}

export const SETTING_GROUPS: ReadonlyArray<{
  id: SettingGroup;
  label: string;
  description: string;
  /** Which admin page edits the group. */
  page: "settings" | "design";
}> = [
  {
    id: "pricing",
    label: "Prices and commission",
    description: "What itakitaa keeps from each booking.",
    page: "settings",
  },
  {
    id: "classes",
    label: "Group classes",
    description: "Limits for classes tutors publish.",
    page: "settings",
  },
  {
    id: "features",
    label: "Features",
    description: "Switches that change what students and tutors see.",
    page: "settings",
  },
  {
    id: "referrals",
    label: "Invite a friend",
    description: "The referral programme: who gets what, paid by itakitaa.",
    page: "settings",
  },
  {
    id: "colors",
    label: "Colours and shape",
    description: "The site's palette. Every colour is checked for readable contrast.",
    page: "design",
  },
  {
    id: "announcement",
    label: "Announcement bar",
    description: "A notice above the header on every page.",
    page: "design",
  },
  {
    id: "hero",
    label: "Home page headline",
    description: "The first words visitors read.",
    page: "design",
  },
  {
    id: "homeSections",
    label: "Home page sections",
    description: "Show or hide sections below the headline.",
    page: "design",
  },
];

export function definitionsForPage(page: "settings" | "design"): SettingDefinition[] {
  const groups = new Set(SETTING_GROUPS.filter((g) => g.page === page).map((g) => g.id));
  return SETTING_DEFINITIONS.filter((definition) => groups.has(definition.group));
}

export function getSettingDefinition(key: string): SettingDefinition | null {
  return SETTING_DEFINITIONS.find((definition) => definition.key === key) ?? null;
}

/** A change needs a short reason so the audit log explains itself. */
export const SETTING_REASON_MIN_LENGTH = 3;
export const SETTING_REASON_MAX_LENGTH = 300;

/** How many past changes the settings centre shows per setting. */
export const SETTING_HISTORY_LIMIT = 10;
