import Link from "next/link";
import { getCurrentUser } from "@/lib/current-user";
import { Logo } from "@/components/ui/Logo";
import { SignOutButton } from "@/components/layout/SignOutButton";

export async function Header() {
  const user = await getCurrentUser().catch(() => null);

  return (
    <header className="border-b border-line/80 bg-cream/90 backdrop-blur">
      <div className="container-page flex min-h-16 items-center justify-between gap-3 py-3">
        <Logo />

        <nav className="flex items-center gap-2 sm:gap-4">
          {user ? (
            <>
              <Link
                href="/dashboard"
                className="text-sm font-medium text-muted hover:text-ink"
              >
                Dashboard
              </Link>
              {user.role === "ADMIN" ? (
                <Link
                  href="/admin"
                  className="text-sm font-medium text-muted hover:text-ink"
                >
                  Admin
                </Link>
              ) : null}
              <SignOutButton />
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="text-sm font-medium text-muted hover:text-ink"
              >
                Log in
              </Link>
              <Link href="/register" className="btn-primary min-h-10 px-3 py-2 text-sm">
                Create account
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
