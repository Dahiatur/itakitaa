import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { AdminBatchCard } from "@/components/admin/AdminBatchCard";
import { adminCan } from "@/lib/admin-permissions";
import { getCurrentUser } from "@/lib/current-user";
import { getBatch } from "@/server/services/payout-queries";

export const metadata: Metadata = { title: "Payout batch", robots: { index: false } };
export const dynamic = "force-dynamic";

/** One past or open weekly batch, with its CSV (D081). */
export default async function AdminPayoutBatchPage(props: { params: Promise<{ id: string }> }) {
  const { id } = await props.params;
  const user = await getCurrentUser();
  if (!user) redirect(`/login?callbackUrl=/admin/payouts/batches/${id}`);
  if (!adminCan(user, "payouts.manage")) notFound();

  const batch = await getBatch(id);
  if (!batch) notFound();

  return (
    <div className="mx-auto max-w-4xl">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="pill bg-brand-soft text-brand-dark">Admin</span>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight">Payout batch</h1>
        </div>
        <Link href="/admin/payouts" className="btn-secondary min-h-10 px-3 py-2 text-sm">
          All payouts
        </Link>
      </div>
      <AdminBatchCard batch={batch} actions={!batch.completedAt} />
    </div>
  );
}
