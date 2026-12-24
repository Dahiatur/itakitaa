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
    /** When the password or Google step finished, in ms (D080). */
    authAt?: number;
    /** When an admin's two-factor code was accepted, in ms (D080). */
    adminVerifiedAt?: number;
    /** The admin got in with a recovery code this login (D080). */
    adminUsedRecoveryCode?: boolean;
  }

  interface User {
    id: string;
    role: AppRole;
    phoneCodeVerified?: boolean;
    pendingGoogle?: { sub: string; email: string; name: string };
    updateError?: string;
    authAt?: number;
    adminVerifiedAt?: number;
    adminUsedRecoveryCode?: boolean;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    uid?: string;
    role?: AppRole;
    iat?: number;
    phoneCodeVerified?: boolean;
    pendingGoogle?: { sub: string; email: string; name: string; authAt?: number };
    updateError?: string;
    authAt?: number;
    adminVerifiedAt?: number;
    adminUsedRecoveryCode?: boolean;
  }
}
