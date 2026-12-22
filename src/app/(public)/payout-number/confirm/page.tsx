import Link from "next/link";
import type { Metadata } from "next";
import { ConfirmPayoutNumberButton } from "@/components/payouts/ConfirmPayoutNumberButton";
import { PAYOUT_CHANGE_HOLD_HOURS } from "@/lib/payouts";
import { previewPayoutNumberChange } from "@/server/services/payout-account-service";

export const metadata: Metadata = { title: "Confirm your payout number", robots: { index: false } };
export const dynamic = "force-dynamic";

/** Where the emailed payout-number link lands (D081). */
export default async function ConfirmPayoutNumberPage(props: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await props.searchParams;
  const preview = token ? await previewPayoutNumberChange(token) : ({ state: "invalid" } as const);

  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <div className="card p-6">
        {preview.state === "ready" && token ? (
          <>
            <h1 className="text-[1.5rem] font-bold">Confirm your payout number</h1>
            <p className="mt-2 text-sm leading-6 text-muted">
              Your itakitaa payouts will go to this bKash account:
            </p>
            <dl className="mt-4 space-y-2 rounded-card border border-rule bg-panel p-4 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Number</dt>
                <dd className="font-mono font-semibold">{preview.maskedNumber}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Name on account</dt>
                <dd className="text-right font-semibold">{preview.accountName}</dd>
              </div>
            </dl>
            <p className="mt-4 mb-5 text-sm leading-6 text-muted">
              {preview.replacesNumber
                ? `This replaces your old number. To keep your earnings safe, payouts wait ${PAYOUT_CHANGE_HOLD_HOURS} hours after you confirm.`
                : "Payouts go out every Sunday."}{" "}
              Didn&apos;t ask for this? Don&apos;t confirm, and change your password.
            </p>
            <ConfirmPayoutNumberButton token={token} />
          </>
        ) : preview.state === "confirmed" ? (
          <>
            <h1 className="text-[1.5rem] font-bold">Already confirmed</h1>
            <p className="mt-2 text-sm leading-6 text-muted">This number is already set for your payouts.</p>
            <Link href="/tutor/payouts" className="btn-secondary mt-5 w-full">
              Go to my payouts
            </Link>
          </>
        ) : (
          <>
            <h1 className="text-[1.5rem] font-bold">This link isn&apos;t working</h1>
            <p className="mt-2 text-sm leading-6 text-muted">
              {preview.state === "expired"
                ? "It has expired, or you asked for a newer one. Add your number again and we'll send a fresh link."
                : "It may be incomplete. Open it from the email again, or add your number again from your Payouts page."}
            </p>
            <Link href="/tutor/payouts" className="btn-secondary mt-5 w-full">
              Go to my payouts
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
