import Link from "next/link";

export function Logo({ className = "" }: { className?: string }) {
  return (
    <Link
      href="/"
      className={`font-display text-[1.375rem] font-extrabold tracking-[-0.03em] text-ballpoint ${className}`}
      aria-label="itakitaa home"
    >
      itakitaa
    </Link>
  );
}
