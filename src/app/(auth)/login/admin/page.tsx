import type { Metadata } from "next";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { AdminCodeForm } from "@/components/auth/AdminCodeForm";
import { AdminTwoFactorSetup } from "@/components/auth/AdminTwoFactorSetup";
import { adminStateNow } from "@/lib/admin-session";
import { authOptions } from "@/lib/auth";
import { getAdminAwaitingCode } from "@/lib/current-user";
import { safeNextPath } from "@/lib/google-auth";
import { getTwoFactorStatus } from "@/server/services/admin-two-factor-service";

export const metadata: Metadata = { title: "Admin code", robots: { index: false } };
export const dynamic = "force-dynamic";

/** The admin's second login step, or first-time setup (D080). */
export default async function AdminCodePage(props: { searchParams: Promise<{ next?: string }> }) {
  const searchParams = await props.searchParams;
  const next = safeNextPath(searchParams.next);
  const loginAgain = `/login?ended=admin&callbackUrl=${encodeURIComponent(next)}`;
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) redirect(`/login?callbackUrl=${encodeURIComponent(next)}`);

  const state = adminStateNow(session);
  if (state === "not-admin" || state === "verified") redirect(next);
  if (state === "expired") redirect(loginAgain);

  const user = await getAdminAwaitingCode();
  if (!user) redirect(loginAgain);

  const status = await getTwoFactorStatus(user.id);
  return status.enabled ? <AdminCodeForm next={next} /> : <AdminTwoFactorSetup next={next} />;
}
