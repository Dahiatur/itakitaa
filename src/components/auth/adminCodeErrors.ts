/** Messages for the admin code step (D080), keyed by session update error. */
export const adminCodeErrors: Record<string, string> = {
  ADMIN_CODE_REQUIRED: "Enter the 6-digit code from your authenticator app.",
  CODE_INCORRECT: "That code doesn't match. Check the app shows itakitaa and try the newest code.",
  TWO_FACTOR_PAUSED: "Too many wrong codes, so the code step is paused for 15 minutes. Please wait and try again.",
  TWO_FACTOR_NOT_SET_UP: "Please scan the QR code first, then type the code it shows.",
  ADMIN_SESSION_ENDED: "For safety, admin logins last 12 hours. Please log in again.",
  STATUS_CHANGED: "Setup changed in another tab. Please reload this page.",
};

export function adminCodeError(code: string | undefined): string {
  return (code && adminCodeErrors[code]) || "We couldn't check that code just now. Please try again.";
}
