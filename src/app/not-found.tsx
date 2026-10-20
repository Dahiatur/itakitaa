import Link from "next/link";

export default function NotFound() {
  return (
    <div className="container-page py-16">
      <div className="card mx-auto max-w-lg p-6 sm:p-8">
        <h1 className="text-2xl font-extrabold tracking-tight">
          This page took a wrong turn.
        </h1>
        <p className="mt-3 text-sm leading-6 text-muted">
          The link may be old, or the page may not exist yet. Let&apos;s get you
          back somewhere useful.
        </p>
        <Link href="/" className="btn-primary mt-6">
          Back to home
        </Link>
      </div>
    </div>
  );
}
