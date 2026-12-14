import Link from "next/link";
import type { Metadata } from "next";
import { ParentLinkButton } from "@/components/notes/ParentLinkButton";
import { previewParentLink } from "@/server/services/session-note-service";

export const metadata: Metadata = { title: "Session notes for parents", robots: { index: false } };
export const dynamic = "force-dynamic";

/** Where a parent lands from the confirm or stop link (D069). */
export default async function ParentUpdatesPage(props: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await props.searchParams;
  const preview = token ? await previewParentLink(token) : { valid: false as const };

  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <div className="card p-6">
        {!preview.valid || !token ? (
          <>
            <h1 className="text-[1.5rem] font-bold">This link isn&apos;t working</h1>
            <p className="mt-2 text-sm leading-6 text-muted">
              It may have expired, or the student changed the email address. Ask them to send a new invitation from
              their itakitaa account.
            </p>
          </>
        ) : preview.action === "confirm" ? (
          <>
            <h1 className="text-[1.5rem] font-bold">Get {preview.studentFirstName}&apos;s session notes</h1>
            <p className="mt-2 mb-5 text-sm leading-6 text-muted">
              {preview.alreadyDone
                ? "You're already receiving them. Nothing more to do."
                : `After each tutoring session, ${preview.studentFirstName}'s tutor writes a short note: what they covered, how it went, homework and what's next. We'll email you a copy. You can stop with one click from any of those emails.`}
            </p>
            {preview.alreadyDone ? null : <ParentLinkButton token={token} action="confirm" />}
          </>
        ) : (
          <>
            <h1 className="text-[1.5rem] font-bold">Stop session notes</h1>
            <p className="mt-2 mb-5 text-sm leading-6 text-muted">
              {preview.alreadyDone
                ? "You're not receiving these any more."
                : `You'll stop getting notes about ${preview.studentFirstName}'s sessions. ${preview.studentFirstName} can invite you again later.`}
            </p>
            {preview.alreadyDone ? null : <ParentLinkButton token={token} action="stop" />}
          </>
        )}
        <p className="mt-6 text-xs text-muted">
          <Link href="/for-parents" className="font-semibold text-brand hover:text-brand-dark">
            How itakitaa works for parents
          </Link>
        </p>
      </div>
    </div>
  );
}
