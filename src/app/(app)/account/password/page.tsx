import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { ChangePasswordForm } from "@/components/account/ChangePasswordForm";
import { getCurrentUser } from "@/lib/current-user";
import { prisma } from "@/lib/db";

export const metadata: Metadata = {
  title: "Change password",
  robots: { index: false },
};
export const dynamic = "force-dynamic";

export default async function ChangePasswordPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?callbackUrl=/account/password");

  const account = await prisma.user.findUnique({
    where: { id: user.id },
    select: { googleId: true },
  });

  return (
    <div className="mx-auto max-w-md">
      <ChangePasswordForm email={user.email} usesGoogle={Boolean(account?.googleId)} />
    </div>
  );
}
