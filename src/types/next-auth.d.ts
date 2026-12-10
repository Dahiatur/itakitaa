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
  }

  interface User {
    id: string;
    role: AppRole;
    phoneCodeVerified?: boolean;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    uid?: string;
    role?: AppRole;
    iat?: number;
    phoneCodeVerified?: boolean;
  }
}
