import {
  AVAILABILITY_STEP_MINUTES,
  MIN_AVAILABILITY_WINDOW_MINUTES,
} from "@/config/booking";

export const DAY_LABELS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

export const DAY_SHORT_LABELS = [
  "Sun",
  "Mon",
  "Tue",
  "Wed",
  "Thu",
  "Fri",
  "Sat",
] as const;

export type WindowRange = {
  dayOfWeek: number;
  startMinute: number;
  endMinute: number;
};

export function isValidDayOfWeek(dayOfWeek: number): boolean {
  return Number.isInteger(dayOfWeek) && dayOfWeek >= 0 && dayOfWeek <= 6;
}

function isOnStep(minute: number): boolean {
  return Number.isInteger(minute) && minute % AVAILABILITY_STEP_MINUTES === 0;
}

/** Clock label for a minute-of-day value. 1440 renders as "Midnight". */
export function formatMinuteLabel(minute: number): string {
  if (minute === 24 * 60) return "Midnight";
  const hours24 = Math.floor(minute / 60);
  const minutes = minute % 60;
  const suffix = hours24 >= 12 ? "PM" : "AM";
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  return `${hours12}:${String(minutes).padStart(2, "0")} ${suffix}`;
}

export function formatWindowLabel(window: WindowRange): string {
  return `${DAY_LABELS[window.dayOfWeek] ?? "Day"} ${formatMinuteLabel(
    window.startMinute,
  )}–${formatMinuteLabel(window.endMinute)}`;
}

/** Minute options for the editor: 12:00 AM through Midnight, every 30 minutes. */
export function availabilityMinuteOptions(role: "start" | "end"): number[] {
  const values: number[] = [];
  for (let minute = 0; minute <= 24 * 60; minute += AVAILABILITY_STEP_MINUTES) {
    if (role === "start" && minute === 24 * 60) continue;
    if (role === "end" && minute === 0) continue;
    values.push(minute);
  }
  return values;
}

export type WindowShapeResult =
  | { ok: true }
  | { ok: false; startMinute?: string; endMinute?: string; form?: string };

/**
 * Shape rules for a single weekly window: 30-minute steps, a real start/end,
 * and at least one full session (60 minutes) inside the window.
 */
export function validateWindowShape(window: WindowRange): WindowShapeResult {
  if (!isValidDayOfWeek(window.dayOfWeek)) {
    return { ok: false, form: "Choose a day of the week." };
  }

  if (
    !Number.isInteger(window.startMinute) ||
    !Number.isInteger(window.endMinute) ||
    window.startMinute < 0 ||
    window.endMinute > 24 * 60
  ) {
    return { ok: false, form: "Choose a start and end time." };
  }

  if (!isOnStep(window.startMinute) || !isOnStep(window.endMinute)) {
    return {
      ok: false,
      form: `Times need to be in ${AVAILABILITY_STEP_MINUTES}-minute steps.`,
    };
  }

  if (window.endMinute <= window.startMinute) {
    return {
      ok: false,
      endMinute: "The end time needs to be after the start time.",
    };
  }

  if (
    window.endMinute - window.startMinute <
    MIN_AVAILABILITY_WINDOW_MINUTES
  ) {
    return {
      ok: false,
      endMinute: `Keep each window at least ${MIN_AVAILABILITY_WINDOW_MINUTES} minutes long.`,
    };
  }

  return { ok: true };
}

export function windowsOverlap(a: WindowRange, b: WindowRange): boolean {
  return (
    a.dayOfWeek === b.dayOfWeek &&
    a.startMinute < b.endMinute &&
    b.startMinute < a.endMinute
  );
}

/** Returns the first existing window that overlaps the candidate, if any. */
export function findOverlappingWindow(
  candidate: WindowRange,
  existing: readonly WindowRange[],
): WindowRange | null {
  for (const window of existing) {
    if (windowsOverlap(candidate, window)) return window;
  }
  return null;
}
