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
import {
  ACCOUNT_LOCKED_MESSAGE,
  isLoginLocked,
  nextFailedLoginState,
} from "@/lib/login-lock";
import { sendAccountLockedEmail } from "@/lib/email/auth-emails";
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
import { adminSessionState } from "@/lib/admin-session";
import { checkAdminLoginCode } from "@/server/services/admin-two-factor-service";

/** A fresh login: start the clock and forget any earlier admin code (D080). */
function startLogin(token: JWT): void {
  token.authAt = Date.now();
  delete token.adminVerifiedAt;
  delete token.adminUsedRecoveryCode;
}

/** The admin's second step (D080): a code from the app or a recovery code. */
async function verifyAdminCode(token: JWT, update: { code?: unknown; recoveryCode?: unknown }): Promise<JWT> {
  if (!token.uid || token.role !== "ADMIN") return token;
  const state = adminSessionState(token, Date.now());
  if (state === "verified") return token;
  if (state === "expired") {
    token.updateError = "ADMIN_SESSION_ENDED";
    return token;
  }
  const code = typeof update.code === "string" ? update.code.trim() : "";
  const recoveryCode = typeof update.recoveryCode === "string" ? update.recoveryCode.trim() : "";
  if (!recoveryCode && !/^\d{6}$/.test(code)) {
    token.updateError = "ADMIN_CODE_REQUIRED";
    return token;
  }
  try {
    const result = await checkAdminLoginCode(token.uid, recoveryCode ? { recoveryCode } : { code });
    token.adminVerifiedAt = Date.now();
    token.adminUsedRecoveryCode = result.method === "recovery";
  } catch (error) {
    // A wrong code must not end the session, so report it instead of throwing.
    token.updateError = error instanceof ApiError ? error.code : "UNKNOWN";
    if (!(error instanceof ApiError)) logger.error("Could not check admin code", error);
  }
  return token;
}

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
  email: string;
  name: string;
  role: string;
  failedLoginCount: number;
  updatedAt: Date;
}): Promise<void> {
  const now = new Date();
  const next = nextFailedLoginState(user, now);
  if (!next.locked) {
    await prisma.user.update({
      where: { id: user.id },
      data: { failedLoginCount: next.failedLoginCount },
    });
    return;
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { failedLoginCount: 0, lockedUntil: next.lockedUntil },
  });
  logger.warn("Password login locked", { userId: user.id, role: user.role });

  // Tell the owner, and leave a trail for admin accounts (D079). Neither may
  // break the login response.
  try {
    if (user.role === "ADMIN") {
      await prisma.auditLog.create({
        data: {
          actorId: null,
          action: "ADMIN_LOGIN_LOCKED",
          entityType: "User",
          entityId: user.id,
          metadata: { lockedUntil: next.lockedUntil.toISOString() },
        },
      });
    }
    await sendAccountLockedEmail({ to: user.email, name: user.name });
  } catch (error) {
    logger.error("Could not record or announce a login lock", error, { userId: user.id });
  }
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

  const passwordMatches = await bcrypt.compare(password, user.passwordHash);
  if (isLoginLocked(user, new Date())) {
    // Only someone who knows the password learns about the lock; a guesser
    // keeps seeing the usual "didn't match" (D079). Guesses don't extend it.
    if (passwordMatches) {
      throw new ApiError("ACCOUNT_LOCKED", ACCOUNT_LOCKED_MESSAGE, 423);
    }
    return null;
  }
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
      startLogin(token);
      delete token.pendingGoogle;
    }
    return token;
  }

  if (update.action === "verifyAdminCode") {
    return verifyAdminCode(token, update as { code?: unknown; recoveryCode?: unknown });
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
        let user: Awaited<ReturnType<typeof checkPasswordLogin>>;
        try {
          user = await checkPasswordLogin(email, password);
        } catch (error) {
          if (error instanceof ApiError) throw new Error(error.code);
          throw error;
        }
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
          startLogin(token);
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
        startLogin(token);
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
        session.authAt = token.authAt;
        session.adminVerifiedAt = token.adminVerifiedAt;
        session.adminUsedRecoveryCode = token.adminUsedRecoveryCode;
      }
      return session;
    },
  },
};
