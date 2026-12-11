import type { Metadata } from "next";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { GooglePhoneCodeForm } from "@/components/auth/GooglePhoneCodeForm";
import { authOptions } from "@/lib/auth";
import { safeNextPath } from "@/lib/google-auth";
import { loginCodeRequired } from "@/server/services/phone-verification-service";

export const metadata: Metadata = { title: "Confirm your phone" };
export const dynamic = "force-dynamic";

export default async function LoginPhonePage(props: {
  searchParams: Promise<{ next?: string }>;
}) {
  const searchParams = await props.searchParams;
  const next = safeNextPath(searchParams.next);
  const session = await getServerSession(authOptions);

  if (!session?.user?.id) redirect("/login");
  if (!(await loginCodeRequired(session.user.role)) || session.phoneCodeVerified) {
    redirect(next);
  }

  return <GooglePhoneCodeForm next={next} />;
}
