import bcrypt from "bcryptjs";
import type { NextAuthOptions } from "next-auth";
import type { JWT } from "next-auth/jwt";
import CredentialsProvider from "next-auth/providers/credentials";
import GoogleProvider from "next-auth/providers/google";
import type { AppRole } from "@/types/next-auth";
import { prisma } from "@/lib/db";
import { getAuthSecret, getGoogleAuthConfig } from "@/lib/env";
import { parseGoogleProfile } from "@/lib/google-auth";
import { logger } from "@/lib/logger";
import { loginSchema } from "@/lib/validation/auth";
import { ApiError } from "@/lib/api";
import {
  loginCodeRequired,
  verifyPhoneCode,
} from "@/server/services/phone-verification-service";
import {
  findUserByGoogleId,
  resolveGoogleSignIn,
} from "@/server/services/google-auth-service";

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

function googleProviders() {
  const config = getGoogleAuthConfig();
  if (!config) return [];
  return [
    GoogleProvider({
      clientId: config.clientId,
      clientSecret: config.clientSecret,
      authorization: { params: { prompt: "select_account" } },
    }),
  ];
}

/**
 * Session updates the browser may ask for (POST /api/auth/session). Both only
 * move a half-finished Google login forward; neither can switch accounts.
 */
async function applySessionUpdate(token: JWT, data: unknown): Promise<JWT> {
  if (!data || typeof data !== "object") return token;
  const update = data as { action?: unknown; code?: unknown };
  delete token.updateError;

  if (update.action === "completeGoogleSignup") {
    if (token.uid || !token.pendingGoogle) return token;
    const user = await findUserByGoogleId(token.pendingGoogle.sub);
    if (user) {
      token.uid = user.id;
      token.role = user.role as AppRole;
      token.phoneCodeVerified = false;
      delete token.pendingGoogle;
    }
    return token;
  }

  if (update.action === "verifyPhoneCode") {
    if (!token.uid || token.phoneCodeVerified) return token;
    const code = typeof update.code === "string" ? update.code.trim() : "";
    if (!/^\d{6}$/.test(code)) {
      token.updateError = "PHONE_CODE_REQUIRED";
      return token;
    }
    try {
      await verifyPhoneCode(token.uid, code);
      token.phoneCodeVerified = true;
    } catch (error) {
      // A wrong code must not end the session, so report it instead of throwing.
      token.updateError = error instanceof ApiError ? error.code : "UNKNOWN";
      if (!(error instanceof ApiError)) {
        logger.error("Could not verify phone code from session update", error);
      }
    }
  }

  return token;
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
        if (await loginCodeRequired(user.role)) {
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
    ...googleProviders(),
  ],
  callbacks: {
    async signIn({ account, profile }) {
      if (account?.provider !== "google") return true;

      const identity = parseGoogleProfile(profile);
      if (!identity) return "/login?error=GoogleEmailUnverified";

      try {
        const result = await resolveGoogleSignIn(identity);
        if (!result.ok) return `/login?error=${result.reason}`;
        return true;
      } catch (error) {
        logger.error("Google sign-in failed", error);
        return "/login?error=GoogleUnavailable";
      }
    },
    async jwt({ token, user, account, profile, trigger, session }) {
      if (account?.provider === "google") {
        const identity = parseGoogleProfile(profile);
        const appUser = identity ? await findUserByGoogleId(identity.sub) : null;
        delete token.updateError;
        if (appUser) {
          token.uid = appUser.id;
          token.role = appUser.role as AppRole;
          delete token.pendingGoogle;
        } else if (identity) {
          delete token.uid;
          delete token.role;
          token.pendingGoogle = {
            sub: identity.sub,
            email: identity.email,
            name: identity.name,
          };
        }
        // Students still confirm a Google login with an SMS code when that is on.
        token.phoneCodeVerified = false;
        return token;
      }

      if (trigger === "update") {
        return applySessionUpdate(token, session);
      }

      if (user) {
        token.uid = user.id;
        token.role = user.role;
        token.phoneCodeVerified = user.phoneCodeVerified ?? false;
      }
      return token;
    },
    async session({ session, token }) {
      if (!token.uid) {
        // Half-way through a Google sign-up: not logged in to any account yet.
        return {
          expires: session.expires,
          pendingGoogle: token.pendingGoogle
            ? { email: token.pendingGoogle.email, name: token.pendingGoogle.name }
            : undefined,
          updateError: token.updateError,
        } as unknown as typeof session;
      }
      session.updateError = token.updateError;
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
