"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button, CopyButton, Field, Highlight } from "@/components/kit";
import { postJson } from "@/lib/client-api";
import { formatTaka } from "@/lib/format";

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
    <div className="space-y-5">
      {!configured ? (
        <div className="error-box">
          Payment instructions aren&apos;t configured on this server yet, so
          please don&apos;t send any money. Nothing has been charged. Contact
          support and we&apos;ll open the payment for you.
        </div>
      ) : (
        <div className="rounded-card border border-rule p-4">
          <h3 className="text-title font-bold">Send money by bKash</h3>
          <dl className="mt-3 grid gap-3">
            <PayRow label="Amount">
              <Highlight className="font-display text-title font-bold">
                {formatTaka(props.amount)}
              </Highlight>
              <CopyButton value={String(props.amount)} label="Copy" />
            </PayRow>
            <PayRow label="To this bKash number">
              <span className="select-all font-display text-title font-bold tracking-wide">
                {props.platformBkashNumber}
              </span>
              <CopyButton
                value={props.platformBkashNumber ?? ""}
                label="Copy"
              />
            </PayRow>
            <PayRow label="Reference, if bKash asks">
              <span className="select-all font-mono font-semibold">
                {props.bookingCode}
              </span>
              <CopyButton value={props.bookingCode} label="Copy" />
            </PayRow>
          </dl>
        </div>
      )}

      {props.steps.length > 0 ? (
        <ol className="list-decimal space-y-1 pl-5 text-small text-muted">
          {props.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      ) : null}

      {expired ? (
        <div className="rounded-card border border-rule bg-panel px-4 py-3 text-small text-muted">
          This hold has ended, so the time was released. Nothing has been
          charged. Please book another slot when you&apos;re ready.
        </div>
      ) : null}

      <form onSubmit={submit} className="grid gap-4" noValidate>
        <h3 className="text-title font-bold">Then tell us you sent it</h3>
        <Field
          id="trxId"
          name="trxId"
          label="bKash transaction ID (TrxID)"
          autoCapitalize="characters"
          autoComplete="off"
          className="[&_input]:font-mono [&_input]:uppercase [&_input::placeholder]:font-sans [&_input::placeholder]:normal-case"
          placeholder="e.g. BKH8X2Q9L1"
          value={trxId}
          onChange={(event) => setTrxId(event.target.value)}
          disabled={disabled}
          required
          hint="It's in the bKash confirmation SMS."
          error={fields.trxId}
        />
        <Field
          id="senderPhone"
          name="senderPhone"
          type="tel"
          inputMode="numeric"
          autoComplete="tel"
          label="bKash number you sent from"
          placeholder="01XXXXXXXXX"
          value={senderPhone}
          onChange={(event) => setSenderPhone(event.target.value)}
          disabled={disabled}
          required
          error={fields.senderPhone}
        />
        <Field
          id="claimedAmount"
          name="claimedAmount"
          type="number"
          inputMode="numeric"
          min={1}
          step={1}
          label="Amount you sent (৳)"
          value={claimedAmount}
          onChange={(event) => setClaimedAmount(event.target.value)}
          disabled={disabled}
          required
          error={fields.claimedAmount}
        />
        <div>
          <label
            htmlFor="studentNote"
            className="mb-1.5 block text-small font-semibold"
          >
            Anything we should know? (optional)
          </label>
          <textarea
            id="studentNote"
            name="studentNote"
            className="min-h-20 w-full resize-y rounded-card border-[1.5px] border-rule bg-paper px-3.5 py-3 text-body placeholder:text-muted/70 focus:border-ballpoint focus:outline-3 focus:outline-ballpoint/20 disabled:bg-panel"
            maxLength={500}
            placeholder="For example: sent from my father's number."
            value={studentNote}
            onChange={(event) => setStudentNote(event.target.value)}
            disabled={disabled}
          />
          {fields.studentNote ? (
            <p className="mt-1.5 text-small font-medium text-margin-text">
              {fields.studentNote}
            </p>
          ) : null}
        </div>

        {error ? (
          <p className="error-box" role="alert">
            {error}
          </p>
        ) : null}

        <Button type="submit" block size="lg" disabled={disabled}>
          {busy
            ? "Sending your details…"
            : expired
              ? "This hold has ended"
              : configured
                ? "Submit payment"
                : "Payment isn't open yet"}
        </Button>
        <p className="rounded-card bg-panel p-3 text-small text-muted">
          A person checks every payment, usually within a few hours. Your slot
          stays reserved for {props.reviewHours} hours after you submit, even if
          the 15-minute hold ends. Your money is held until the session happens.
        </p>
      </form>

      {props.supportWhatsapp ? (
        <p className="text-small text-muted">
          Trouble with bKash?{" "}
          <a
            href={`https://wa.me/${props.supportWhatsapp.replace(/\D/g, "")}`}
            className="font-semibold text-ballpoint"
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

function PayRow({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <dt className="text-small text-muted">{label}</dt>
      <dd className="mt-0.5 flex flex-wrap items-center gap-2">{children}</dd>
    </div>
  );
}
