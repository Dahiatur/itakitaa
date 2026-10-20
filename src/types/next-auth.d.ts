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
  }

  interface User {
    id: string;
    role: AppRole;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    uid?: string;
    role?: AppRole;
    iat?: number;
  }
}
