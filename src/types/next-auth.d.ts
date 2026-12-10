import type { DefaultSession } from "next-auth";

export type AppRole = "STUDENT" | "TUTOR" | "ADMIN";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: AppRole;
      iat?: number;
    } & DefaultSession["user"];
    iat?: number;
    phoneCodeVerified?: boolean;
    /** Set while someone who came from Google still has to finish signing up. */
    pendingGoogle?: { email: string; name: string };
    /** Error code from the last session update, such as a wrong SMS code. */
    updateError?: string;
  }

  interface User {
    id: string;
    role: AppRole;
    phoneCodeVerified?: boolean;
    pendingGoogle?: { sub: string; email: string; name: string };
    updateError?: string;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    uid?: string;
    role?: AppRole;
    iat?: number;
    phoneCodeVerified?: boolean;
    pendingGoogle?: { sub: string; email: string; name: string };
    updateError?: string;
  }
}
