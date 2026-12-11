import Link from "next/link";
import { ArrowRight } from "@phosphor-icons/react/dist/ssr";
import { cx } from "@/components/kit/cx";

export type AnnouncementTone = "brand" | "ink" | "highlight";

const tones: Record<AnnouncementTone, string> = {
  brand: "bg-ballpoint text-white",
  ink: "bg-ink text-white",
  highlight: "bg-highlighter text-ink",
};

/** The admin-set notice above the header (D060). */
export function AnnouncementBar({
  text,
  link,
  tone,
}: {
  text: string;
  link: string;
  tone: AnnouncementTone;
}) {
  const external = link.startsWith("https://");
  const content = (
    <>
      <span>{text}</span>
      {link ? <ArrowRight aria-hidden size={14} weight="bold" className="shrink-0" /> : null}
    </>
  );
  const className =
    "container-page flex min-h-9 items-center justify-center gap-1.5 py-2 text-center text-small font-semibold";

  return (
    <div role="region" aria-label="Announcement" className={cx(tones[tone] ?? tones.brand)}>
      {link ? (
        external ? (
          <a href={link} target="_blank" rel="noopener noreferrer" className={cx(className, "hover:underline")}>
            {content}
          </a>
        ) : (
          <Link href={link} className={cx(className, "hover:underline")}>
            {content}
          </Link>
        )
      ) : (
        <p className={className}>{content}</p>
      )}
    </div>
  );
}
