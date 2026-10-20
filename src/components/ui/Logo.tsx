import Link from "next/link";

export function Logo({ className = "" }: { className?: string }) {
  return (
    <Link
      href="/"
      className={`text-xl font-extrabold tracking-tight text-brand ${className}`}
      aria-label="itakitaa home"
    >
      itakitaa<span className="text-accent">.</span>
    </Link>
  );
}
