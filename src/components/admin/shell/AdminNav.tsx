"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowsCounterClockwise,
  CalendarCheck,
  ChalkboardTeacher,
  ChartLine,
  ClockCounterClockwise,
  Flag,
  IdentificationCard,
  GearSix,
  Gift,
  LockKey,
  Money,
  PaintBrush,
  Scales,
  ShieldWarning,
  SquaresFour,
  StarHalf,
  UserPlus,
  UsersThree,
  Wallet,
  WarningOctagon,
  type Icon,
} from "@phosphor-icons/react";
import {
  ADMIN_NAV,
  activeAdminHref,
  type AdminNavIcon,
} from "@/config/admin-nav";
import { cx } from "@/components/kit/cx";

const ICONS: Record<AdminNavIcon, Icon> = {
  overview: SquaresFour,
  bookings: CalendarCheck,
  classes: UsersThree,
  payments: Wallet,
  tutors: ChalkboardTeacher,
  users: IdentificationCard,
  refunds: ArrowsCounterClockwise,
  payouts: Money,
  disputes: Scales,
  safety: ShieldWarning,
  flags: Flag,
  reports: WarningOctagon,
  reviews: StarHalf,
  audit: ClockCounterClockwise,
  settings: GearSix,
  design: PaintBrush,
  referrals: Gift,
  finance: ChartLine,
  security: LockKey,
  team: UserPlus,
};

export type AdminNavBadges = Partial<Record<string, number>>;

/** Grouped admin sections with work-waiting badges. */
export function AdminNav({
  badges,
  allowed,
  onNavigate,
}: {
  /** Count per nav href. */
  badges: AdminNavBadges;
  /** Hrefs the admin's role may open. */
  allowed: string[];
  onNavigate?: () => void;
}) {
  const pathname = usePathname() ?? "/admin";
  const active = activeAdminHref(pathname);
  const allowedSet = new Set(allowed);

  return (
    <nav aria-label="Admin sections" className="space-y-3 lg:space-y-2">
      {ADMIN_NAV.map((group, index) => {
        const items = group.items.filter((item) => allowedSet.has(item.href));
        if (items.length === 0) return null;
        return (
          <div key={group.label || `group-${index}`}>
            {group.label ? (
              <p className="px-3 pb-1 text-xs font-semibold uppercase tracking-wide text-muted">
                {group.label}
              </p>
            ) : null}
            <ul className="space-y-0.5">
              {items.map((item) => {
                const Glyph = ICONS[item.icon];
                const count = badges[item.href] ?? 0;
                const current = active === item.href;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={onNavigate}
                      aria-current={current ? "page" : undefined}
                      className={cx(
                        "flex min-h-11 items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors lg:min-h-8 lg:py-1",
                        current
                          ? "bg-ballpoint-soft font-semibold text-ballpoint-dark"
                          : "text-ink hover:bg-panel",
                      )}
                    >
                      <Glyph
                        aria-hidden
                        size={18}
                        weight={current ? "fill" : "regular"}
                        className={current ? "text-ballpoint" : "text-muted"}
                      />
                      <span className="min-w-0 flex-1 truncate">{item.label}</span>
                      {count > 0 ? (
                        <span
                          className={cx(
                            "min-w-6 rounded-full px-1.5 py-0.5 text-center text-xs font-semibold tabular-nums",
                            item.urgent
                              ? "bg-margin-soft text-margin-text"
                              : "bg-panel text-ink",
                          )}
                        >
                          {count > 99 ? "99+" : count}
                          <span className="sr-only"> waiting</span>
                        </span>
                      ) : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}
