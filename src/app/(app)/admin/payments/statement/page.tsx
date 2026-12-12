import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AdminStatementMatcher } from "@/components/admin/AdminStatementMatcher";
import { AdminPageHeader } from "@/components/admin/shell/AdminPageHeader";
import { adminCan } from "@/lib/admin-permissions";
import { getCurrentUser } from "@/lib/current-user";

export const metadata: Metadata = {
  title: "Match a bKash statement",
  robots: { index: false },
};
export const dynamic = "force-dynamic";

export default async function AdminStatementPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?callbackUrl=/admin/payments/statement");
  if (!adminCan(user, "payments.manage")) notFound();

  return (
    <div className="mx-auto max-w-5xl">
      <AdminPageHeader
        eyebrow="Payments"
        title="Match a bKash statement"
        description="Export the statement from the bKash app or portal as a CSV and drop it here. Matching changes nothing. You confirm the matches you tick, and each one is checked again on the server."
        actions={
          <Link href="/admin/payments" className="btn-secondary min-h-10 px-3 py-2 text-sm">
            Back to queue
          </Link>
        }
      />
      <AdminStatementMatcher />
    </div>
  );
}
