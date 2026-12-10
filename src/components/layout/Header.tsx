import Link from "next/link";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { Logo } from "@/components/ui/Logo";
import { SignOutButton } from "@/components/layout/SignOutButton";

export async function Header() {
  // Use the JWT only for display. Protected pages still call getCurrentUser()
  // for the database ban, suspension, and session-invalidation checks.
  const session = await getServerSession(authOptions).catch(() => null);
  const user = session?.user;

  return (
    <header className="border-b border-line/80 bg-cream/90 backdrop-blur-sm">
      <div className="container-page flex min-h-16 items-center justify-between gap-3 py-3">
        <Logo />

        <nav className="flex items-center gap-2 sm:gap-4">
          {user ? (
            <>
              <div className="hidden items-center gap-4 md:flex">
                <Link
                  href="/dashboard"
                  className="inline-flex min-h-11 items-center text-sm font-medium text-muted hover:text-ink"
                >
                  Dashboard
                </Link>
                {user.role === "STUDENT" ? (
                  <Link
                    href="/classes"
                    className="inline-flex min-h-11 items-center text-sm font-medium text-muted hover:text-ink"
                  >
                    Group classes
                  </Link>
                ) : null}
                {user.role === "ADMIN" ? (
                  <Link
                    href="/admin"
                    className="inline-flex min-h-11 items-center text-sm font-medium text-muted hover:text-ink"
                  >
                    Admin
                  </Link>
                ) : null}
                {user.role === "TUTOR" ? (
                  <>
                    <Link
                      href="/tutor/profile"
                      className="inline-flex min-h-11 items-center text-sm font-medium text-muted hover:text-ink"
                    >
                      Profile
                    </Link>
                    <Link
                      href="/tutor/availability"
                      className="inline-flex min-h-11 items-center text-sm font-medium text-muted hover:text-ink"
                    >
                      Availability
                    </Link>
                    <Link
                      href="/tutor/classes"
                      className="inline-flex min-h-11 items-center text-sm font-medium text-muted hover:text-ink"
                    >
                      Classes
                    </Link>
                  </>
                ) : null}
              </div>
              <SignOutButton />
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="hidden min-h-11 items-center text-sm font-medium text-muted hover:text-ink sm:inline-flex"
              >
                Log in
              </Link>
              <Link
                href="/register"
                className="btn-primary min-h-10 px-3 py-2 text-sm"
              >
                Create account
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
