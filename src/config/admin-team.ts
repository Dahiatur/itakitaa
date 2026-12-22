/**
 * Team invites (D082). Invites stay closed until admin two-factor sign-in
 * (D080) is live and asks every new admin to set it up, so nobody joins the
 * panel with a password alone. Turn this on in the same change that makes
 * two-factor setup required for invited admins.
 */
export const TEAM_INVITES_OPEN = false;

/** How long an invite link works. */
export const ADMIN_INVITE_DAYS = 3;

/** Most invites waiting at once, to limit harm from a misused Owner account. */
export const MAX_PENDING_ADMIN_INVITES = 10;
