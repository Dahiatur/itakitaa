import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { safeNextPath } from "@/lib/google-auth";
import { adminCodePath, adminStateNow } from "@/lib/admin-session";
import { loginCodeRequired } from "@/server/services/phone-verification-service";

export const dynamic = "force-dynamic";

/**
 * Where Google sends people back to (D053): finish sign-up, confirm the SMS
 * code, or go straight on to where they were heading.
 */
export default async function LoginContinuePage(props: {
  searchParams: Promise<{ next?: string }>;
}) {
  const searchParams = await props.searchParams;
  const next = safeNextPath(searchParams.next);
  const nextQuery = `next=${encodeURIComponent(next)}`;
  const session = await getServerSession(authOptions);

  if (session?.pendingGoogle) redirect(`/register/google?${nextQuery}`);
  if (!session?.user?.id) redirect("/login");

  const adminState = adminStateNow(session);
  if (adminState === "needs-code" || adminState === "expired") redirect(adminCodePath(next));

  if ((await loginCodeRequired(session.user.role)) && !session.phoneCodeVerified) {
    redirect(`/login/phone?${nextQuery}`);
  }

  redirect(next);
}
