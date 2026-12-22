import { withAuth } from "next-auth/middleware";
import { NextResponse } from "next/server";
import { adminCodePath, adminSessionState } from "@/lib/admin-session";

export default withAuth(
  function proxy(request) {
    const token = request.nextauth.token;
    const path = request.nextUrl.pathname;
    const next = `${path}${request.nextUrl.search}`;

    // Admins (D080): a two-factor code at each login, and 12 hours at most.
    const adminState = adminSessionState(token ?? {}, Date.now());
    if (adminState === "needs-code") {
      return NextResponse.redirect(new URL(adminCodePath(next), request.url));
    }
    if (adminState === "expired") {
      const login = new URL("/login", request.url);
      login.searchParams.set("callbackUrl", next);
      login.searchParams.set("ended", "admin");
      return NextResponse.redirect(login);
    }

    if (path.startsWith("/admin") && token?.role !== "ADMIN") {
      return new NextResponse("Forbidden", {
        status: 403,
        headers: { "content-type": "text/plain; charset=utf-8" },
      });
    }
  },
  {
    pages: {
      signIn: "/login",
    },
    callbacks: {
      authorized: ({ token }) => Boolean(token?.uid),
    },
  },
);

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/admin/:path*",
    "/tutor/:path*",
    "/book/:path*",
    "/bookings/:path*",
    "/account/:path*",
  ],
};
