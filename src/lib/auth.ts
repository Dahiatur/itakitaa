import bcrypt from "bcryptjs";
import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import type { AppRole } from "@/types/next-auth";
import { prisma } from "@/lib/db";
import { getAuthSecret } from "@/lib/env";
import { logger } from "@/lib/logger";
import { loginSchema } from "@/lib/validation/auth";
import { ApiError } from "@/lib/api";
import {
  isLoginCodeRequired,
  verifyPhoneCode,
} from "@/server/services/phone-verification-service";

async function findUserForLogin(email: string) {
  let lastError: unknown;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      return await prisma.user.findUnique({ where: { email } });
    } catch (error) {
      lastError = error;
      if (attempt === 0) {
        await new Promise((resolve) => setTimeout(resolve, 300));
      }
    }
  }

  throw lastError;
}

async function recordFailedLogin(user: {
  id: string;
  failedLoginCount: number;
}): Promise<void> {
  const nextCount = user.failedLoginCount + 1;
  if (nextCount >= 10) {
    await prisma.user.update({
      where: { id: user.id },
      data: {
        failedLoginCount: 0,
        lockedUntil: new Date(Date.now() + 15 * 60 * 1000),
      },
    });
    return;
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { failedLoginCount: nextCount },
  });
}

/**
 * Password half of the login, shared by NextAuth and the login-code route so
 * both apply the same lockout. Returns the active user, or null.
 */
export async function checkPasswordLogin(email: string, password: string) {
  let user: Awaited<ReturnType<typeof findUserForLogin>>;
  try {
    user = await findUserForLogin(email);
  } catch (error) {
    logger.error("Could not look up user during login", error);
    throw new Error("AUTH_DB_UNAVAILABLE");
  }
  if (!user) return null;

  if (user.lockedUntil && user.lockedUntil.getTime() > Date.now()) {
    return null;
  }

  const passwordMatches = await bcrypt.compare(password, user.passwordHash);
  if (!passwordMatches) {
    await recordFailedLogin(user);
    return null;
  }

  if (user.isBanned) return null;
  if (user.suspendedUntil && user.suspendedUntil.getTime() > Date.now()) {
    return null;
  }

  if (user.failedLoginCount !== 0 || user.lockedUntil) {
    await prisma.user.update({
      where: { id: user.id },
      data: { failedLoginCount: 0, lockedUntil: null },
    });
  }

  return user;
}

export const authOptions: NextAuthOptions = {
  secret: getAuthSecret(),
  session: {
    strategy: "jwt",
    maxAge: 7 * 24 * 60 * 60,
    updateAge: 24 * 60 * 60,
  },
  pages: {
    signIn: "/login",
    error: "/login",
  },
  providers: [
    CredentialsProvider({
      name: "Email and password",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
        code: { label: "SMS code", type: "text" },
      },
      async authorize(credentials) {
        const parsed = loginSchema.safeParse(credentials);
        if (!parsed.success) return null;

        const { email, password, code } = parsed.data;
        const user = await checkPasswordLogin(email, password);
        if (!user) return null;

        let phoneCodeVerified = false;
        if (isLoginCodeRequired(user.role)) {
          if (!code) throw new Error("PHONE_CODE_REQUIRED");
          try {
            await verifyPhoneCode(user.id, code);
          } catch (error) {
            if (error instanceof ApiError) throw new Error(error.code);
            throw error;
          }
          phoneCodeVerified = true;
        }

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role as AppRole,
          phoneCodeVerified,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.uid = user.id;
        token.role = user.role;
        token.phoneCodeVerified = user.phoneCodeVerified ?? false;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.uid ?? "";
        session.user.role = token.role ?? "STUDENT";
        session.iat = token.iat;
        session.phoneCodeVerified = token.phoneCodeVerified ?? false;
      }
      return session;
    },
  },
};
