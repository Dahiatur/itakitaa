import { DateTime } from "luxon";
import {
  BOOKING_HORIZON_DAYS,
  MIN_LEAD_MINUTES,
  SESSION_MINUTES,
  SLOT_INCREMENT_MINUTES,
  TIMEZONE,
} from "@/config/booking";

export type AvailabilityWindowLike = {
  dayOfWeek: number; // 0 = Sunday ... 6 = Saturday, Dhaka local time
  startMinute: number; // minutes from Dhaka midnight
  endMinute: number;
};

export type BusyRange = {
  startAt: Date;
  endAt: Date;
};

export type BookingSlot = {
  startAt: Date;
  endAt: Date;
};

export type GenerateSlotsInput = {
  now: Date;
  windows: readonly AvailabilityWindowLike[];
  busy?: readonly BusyRange[];
  sessionMinutes?: number;
  incrementMinutes?: number;
  leadMinutes?: number;
  horizonDays?: number;
  zone?: string;
};

function isUsableWindow(window: AvailabilityWindowLike): boolean {
  return (
    Number.isInteger(window.dayOfWeek) &&
    window.dayOfWeek >= 0 &&
    window.dayOfWeek <= 6 &&
    Number.isInteger(window.startMinute) &&
    Number.isInteger(window.endMinute) &&
    window.startMinute >= 0 &&
    window.endMinute <= 24 * 60 &&
    window.endMinute > window.startMinute
  );
}

function overlapsBusy(
  startMs: number,
  endMs: number,
  busy: readonly BusyRange[],
): boolean {
  return busy.some((range) => {
    const busyStart = range.startAt.getTime();
    const busyEnd = range.endAt.getTime();
    return startMs < busyEnd && endMs > busyStart;
  });
}

/**
 * Pure slot generation. No database access, `now` is injected, and the timezone
 * is explicit, so every rule here is deterministic and testable (D024).
 *
 * Rules (D005, D006):
 * - sessions are 60 minutes and start on the Dhaka wall-clock hour;
 * - a slot must start at least `leadMinutes` from `now`, inclusive;
 * - a slot must start no later than `now + horizonDays`, inclusive;
 * - slots that overlap a busy range are omitted;
 * - overlapping or duplicate windows can never produce duplicate slots.
 */
export function generateSlots({
  now,
  windows,
  busy = [],
  sessionMinutes = SESSION_MINUTES,
  incrementMinutes = SLOT_INCREMENT_MINUTES,
  leadMinutes = MIN_LEAD_MINUTES,
  horizonDays = BOOKING_HORIZON_DAYS,
  zone = TIMEZONE,
}: GenerateSlotsInput): BookingSlot[] {
  if (sessionMinutes <= 0 || incrementMinutes <= 0) return [];

  const nowZoned = DateTime.fromJSDate(now, { zone });
  if (!nowZoned.isValid) return [];

  const earliest = nowZoned.plus({ minutes: leadMinutes });
  const latest = nowZoned.plus({ days: horizonDays });
  const earliestMs = earliest.toMillis();
  const latestMs = latest.toMillis();

  const usableWindows = windows.filter(isUsableWindow);
  if (usableWindows.length === 0) return [];

  const slotsByStart = new Map<number, BookingSlot>();

  let day = earliest.startOf("day");
  let guard = 0;

  while (day.toMillis() <= latestMs && guard < 400) {
    guard += 1;
    // Luxon: Monday = 1 ... Sunday = 7. Availability uses Sunday = 0.
    const dayOfWeek = day.weekday % 7;
    const dayStart = day.startOf("day");

    for (const window of usableWindows) {
      if (window.dayOfWeek !== dayOfWeek) continue;

      for (
        let minute = window.startMinute;
        minute + sessionMinutes <= window.endMinute;
        minute += incrementMinutes
      ) {
        // Sessions start on the hour, even inside a :30 window boundary.
        if (minute % 60 !== 0) continue;

        const start = dayStart.plus({ minutes: minute });
        const startMs = start.toMillis();
        if (startMs < earliestMs || startMs > latestMs) continue;

        const endMs = startMs + sessionMinutes * 60_000;
        if (overlapsBusy(startMs, endMs, busy)) continue;
        if (slotsByStart.has(startMs)) continue;

        slotsByStart.set(startMs, {
          startAt: new Date(startMs),
          endAt: new Date(endMs),
        });
      }
    }

    day = dayStart.plus({ days: 1 });
  }

  return Array.from(slotsByStart.values()).sort(
    (a, b) => a.startAt.getTime() - b.startAt.getTime(),
  );
}

export function dhakaDateKey(date: Date, zone = TIMEZONE): string {
  return DateTime.fromJSDate(date, { zone }).toISODate() ?? "";
}

export function dhakaTimeLabel(date: Date, zone = TIMEZONE): string {
  return DateTime.fromJSDate(date, { zone }).toFormat("h:mm a", {
    locale: "en-US",
  });
}

export function dhakaDateLabel(date: Date, zone = TIMEZONE): string {
  return DateTime.fromJSDate(date, { zone }).toFormat("ccc, d LLL", {
    locale: "en-US",
  });
}

export type SlotDisplay = {
  startAtIso: string;
  startAt: Date;
  endAt: Date;
  timeLabel: string;
};

export type SlotDisplayGroup = {
  dateKey: string;
  dateLabel: string;
  slots: SlotDisplay[];
};

/**
 * Groups already-generated slots for display, using Dhaka labels computed on
 * the server so client hydration always matches (D024).
 */
export function groupSlotsForDisplay(
  slots: readonly BookingSlot[],
  zone = TIMEZONE,
): SlotDisplayGroup[] {
  const groups = new Map<string, SlotDisplayGroup>();

  for (const slot of slots) {
    const dateKey = dhakaDateKey(slot.startAt, zone);
    let group = groups.get(dateKey);
    if (!group) {
      group = {
        dateKey,
        dateLabel: dhakaDateLabel(slot.startAt, zone),
        slots: [],
      };
      groups.set(dateKey, group);
    }

    group.slots.push({
      startAt: slot.startAt,
      endAt: slot.endAt,
      startAtIso: slot.startAt.toISOString(),
      timeLabel: dhakaTimeLabel(slot.startAt, zone),
    });
  }

  return Array.from(groups.values());
}
