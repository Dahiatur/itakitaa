/**
 * Team invites (D082). Open since D080: an invited admin is sent to
 * two-factor setup on their first visit to the panel, so nobody joins with a
 * password alone.
 */
export const TEAM_INVITES_OPEN = true;

/** How long an invite link works. */
export const ADMIN_INVITE_DAYS = 3;

/** Most invites waiting at once, to limit harm from a misused Owner account. */
export const MAX_PENDING_ADMIN_INVITES = 10;
