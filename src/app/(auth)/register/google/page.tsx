import type { Metadata } from "next";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { GoogleSignupForm } from "@/components/auth/GoogleSignupForm";
import { isUniversityEmail } from "@/config/universities";
import { authOptions } from "@/lib/auth";
import { safeNextPath } from "@/lib/google-auth";

export const metadata: Metadata = { title: "Finish signing up" };
export const dynamic = "force-dynamic";

export default async function GoogleSignupPage(props: {
  searchParams: Promise<{ next?: string }>;
}) {
  const searchParams = await props.searchParams;
  const next = safeNextPath(searchParams.next);
  const session = await getServerSession(authOptions);

  if (session?.user?.id) {
    redirect(`/login/continue?next=${encodeURIComponent(next)}`);
  }
  if (!session?.pendingGoogle) redirect("/register");

  return (
    <GoogleSignupForm
      email={session.pendingGoogle.email}
      initialName={session.pendingGoogle.name}
      canTutor={isUniversityEmail(session.pendingGoogle.email)}
      next={next}
    />
  );
}
