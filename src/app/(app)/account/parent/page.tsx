import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { Badge } from "@/components/kit";
import { ParentContactForm } from "@/components/notes/ParentContactForm";
import { PARENT_CONFIRM_DAYS } from "@/config/notes";
import { getCurrentUser } from "@/lib/current-user";
import { getParentContact } from "@/server/services/session-note-service";

export const metadata: Metadata = { title: "Parent updates", robots: { index: false } };
export const dynamic = "force-dynamic";

const dateTime = new Intl.DateTimeFormat("en-BD", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

export default async function ParentUpdatesSettingsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?callbackUrl=/account/parent");
  if (user.role !== "STUDENT") redirect("/dashboard");

  const parent = await getParentContact(user.id);
  const state = parent.confirmedAt ? "confirmed" : parent.email ? "waiting" : "none";

  return (
    <div className="mx-auto max-w-xl space-y-5">
      <header>
        <h1 className="text-[1.75rem] font-bold sm:text-[2.25rem]">Parent updates</h1>
        <p className="mt-1 text-muted">
          After each session your tutor writes a short note: what you covered, how it went, homework and
          what&apos;s next. You can send a copy to a parent or guardian.
        </p>
      </header>

      <section className="card p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold">Who gets a copy</h2>
          {state === "confirmed" ? (
            <Badge tone="highlight">Receiving notes</Badge>
          ) : state === "waiting" ? (
            <Badge tone="warning">Waiting for them to confirm</Badge>
          ) : null}
        </div>
        <p className="mt-1 mb-4 text-sm leading-6 text-muted">
          {state === "confirmed" && parent.confirmedAt
            ? `${parent.name ?? "They"} confirmed on ${dateTime.format(parent.confirmedAt)}.`
            : state === "waiting" && parent.invitedAt
              ? `We emailed ${parent.email} on ${dateTime.format(parent.invitedAt)}. Notes start once they press the button in that email (it works for ${PARENT_CONFIRM_DAYS} days).`
              : "We'll email them once to ask if they want the notes. Nothing else is sent unless they say yes."}
        </p>
        <ParentContactForm
          initialName={parent.name ?? ""}
          initialEmail={parent.email ?? ""}
          state={state}
        />
      </section>

      <p className="text-xs leading-5 text-muted">
        Parents only see session notes. They never see your messages, payments or anything else on your account,
        and they can stop the emails with one click.
      </p>
    </div>
  );
}
