"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { postJson } from "@/lib/client-api";

type SubmitResponse = {
  bookingId: string;
  status: string;
  reviewExpiresAt: string;
};

export function PaymentInstructions(props: {
  bookingId: string;
  amount: number;
  bookingCode: string;
  platformBkashNumber: string | null;
  steps: string[];
  reviewHours: number;
  holdExpiresAtIso: string;
  supportWhatsapp: string | null;
}) {
  const router = useRouter();
  const [senderPhone, setSenderPhone] = useState("");
  const [trxId, setTrxId] = useState("");
  const [claimedAmount, setClaimedAmount] = useState(String(props.amount));
  const [studentNote, setStudentNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [expired, setExpired] = useState(
    () => Date.now() >= new Date(props.holdExpiresAtIso).getTime(),
  );

  useEffect(() => {
    function tick() {
      setExpired(Date.now() >= new Date(props.holdExpiresAtIso).getTime());
    }
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [props.holdExpiresAtIso]);

  const configured = Boolean(props.platformBkashNumber);
  const disabled = busy || !configured || expired;

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setFields({});

    const result = await postJson<SubmitResponse>(
      `/api/bookings/${props.bookingId}/payment`,
      {
        senderPhone,
        trxId,
        claimedAmount: Number(claimedAmount),
        studentNote,
      },
    );

    setBusy(false);

    if (!result.ok) {
      setError(result.error.message);
      setFields(result.error.fields ?? {});
      return;
    }

    router.refresh();
  }

  return (
    <div className="space-y-4">
      {!configured ? (
        <div className="error-box">
          Payment instructions aren&apos;t configured on this server yet, so
          please don&apos;t send any money. Nothing has been charged. Contact
          support and we&apos;ll open the payment for you.
        </div>
      ) : (
        <div className="rounded-xl border border-brand/20 bg-brand-soft/70 px-4 py-3 text-sm leading-6 text-brand-dark">
          <p className="font-semibold">Send money by bKash</p>
          <p className="mt-1">
            Send exactly <strong>৳{props.amount}</strong> to{" "}
            <strong className="select-all font-mono">
              {props.platformBkashNumber}
            </strong>
            . Use <strong className="font-mono">{props.bookingCode}</strong> as
            the reference if bKash asks for one.
          </p>
        </div>
      )}

      {props.steps.length > 0 ? (
        <ol className="list-decimal space-y-1 pl-5 text-sm leading-6 text-muted">
          {props.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      ) : null}

      {expired ? (
        <div className="rounded-xl border border-line bg-cream px-4 py-3 text-sm leading-6 text-muted">
          This hold has ended, so the time was released. Nothing has been
          charged. Please book another slot when you&apos;re ready.
        </div>
      ) : null}

      <form onSubmit={submit} className="space-y-3">
        <div>
          <label htmlFor="senderPhone" className="label">
            bKash number you sent from
          </label>
          <input
            id="senderPhone"
            name="senderPhone"
            type="tel"
            inputMode="numeric"
            autoComplete="tel"
            className="field"
            placeholder="01XXXXXXXXX"
            value={senderPhone}
            onChange={(event) => setSenderPhone(event.target.value)}
            disabled={disabled}
            required
          />
          {fields.senderPhone ? (
            <p className="mt-1 text-sm text-danger">{fields.senderPhone}</p>
          ) : null}
        </div>

        <div>
          <label htmlFor="trxId" className="label">
            bKash transaction ID
          </label>
          <input
            id="trxId"
            name="trxId"
            type="text"
            autoCapitalize="characters"
            autoComplete="off"
            className="field font-mono uppercase"
            placeholder="e.g. BKH8X2Q9L1"
            value={trxId}
            onChange={(event) => setTrxId(event.target.value)}
            disabled={disabled}
            required
          />
          <p className="mt-1 text-xs leading-5 text-muted">
            Find it in the bKash confirmation SMS. It usually starts with letters
            and numbers.
          </p>
          {fields.trxId ? (
            <p className="mt-1 text-sm text-danger">{fields.trxId}</p>
          ) : null}
        </div>

        <div>
          <label htmlFor="claimedAmount" className="label">
            Amount you sent (৳)
          </label>
          <input
            id="claimedAmount"
            name="claimedAmount"
            type="number"
            inputMode="numeric"
            min={1}
            step={1}
            className="field"
            value={claimedAmount}
            onChange={(event) => setClaimedAmount(event.target.value)}
            disabled={disabled}
            required
          />
          <p className="mt-1 text-xs leading-5 text-muted">
            Please send the exact amount. We can only confirm an exact match.
          </p>
          {fields.claimedAmount ? (
            <p className="mt-1 text-sm text-danger">{fields.claimedAmount}</p>
          ) : null}
        </div>

        <div>
          <label htmlFor="studentNote" className="label">
            Anything we should know? (optional)
          </label>
          <textarea
            id="studentNote"
            name="studentNote"
            className="field min-h-20 resize-y"
            maxLength={500}
            placeholder="For example: sent from my father's number."
            value={studentNote}
            onChange={(event) => setStudentNote(event.target.value)}
            disabled={disabled}
          />
          {fields.studentNote ? (
            <p className="mt-1 text-sm text-danger">{fields.studentNote}</p>
          ) : null}
        </div>

        {error ? (
          <p className="error-box" role="alert">
            {error}
          </p>
        ) : null}

        <button
          type="submit"
          className="btn-primary w-full"
          disabled={disabled}
        >
          {busy
            ? "Sending your details…"
            : expired
              ? "This hold has ended"
              : configured
                ? "Submit payment details"
                : "Payment isn't open yet"}
        </button>
        <p className="text-xs leading-5 text-muted">
          A human checks every payment. Your slot stays reserved for{" "}
          {props.reviewHours} hours after you submit, even if the first 15-minute
          hold ends.
        </p>
      </form>

      {props.supportWhatsapp ? (
        <p className="text-xs leading-5 text-muted">
          Trouble with bKash?{" "}
          <a
            href={`https://wa.me/${props.supportWhatsapp.replace(/\D/g, "")}`}
            className="font-semibold text-brand"
            target="_blank"
            rel="noreferrer"
          >
            Message support on WhatsApp
          </a>
          .
        </p>
      ) : null}
    </div>
  );
}
