import Link from "next/link";
import { WORDMARK_PATH } from "@/lib/wordmark";

export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 1461 330"
      className={`h-auto ${className}`}
      role="img"
      aria-label="itakitaa"
      fill="currentColor"
    >
      <path fillRule="evenodd" d={WORDMARK_PATH} />
    </svg>
  );
}

export function Logo({ className = "" }: { className?: string }) {
  return (
    <Link href="/" className={`inline-flex items-center text-ballpoint ${className}`} aria-label="itakitaa home">
      <Wordmark className="w-[6.25rem]" />
    </Link>
  );
}
