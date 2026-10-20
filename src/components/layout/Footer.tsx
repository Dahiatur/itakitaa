import Link from "next/link";

export function Footer() {
  return (
    <footer className="mt-12 border-t border-line/80 py-8">
      <div className="container-page flex flex-col gap-3 text-sm text-muted sm:flex-row sm:items-center sm:justify-between">
        <p>
          itakitaa — peer tutoring, made human. Built for students in Bangladesh.
        </p>
        <div className="flex items-center gap-4">
          <Link href="/search" className="hover:text-ink">
            Find a tutor
          </Link>
          <Link href="/login" className="hover:text-ink">
            Log in
          </Link>
          <Link href="/register" className="hover:text-ink">
            Create account
          </Link>
        </div>
      </div>
    </footer>
  );
}
