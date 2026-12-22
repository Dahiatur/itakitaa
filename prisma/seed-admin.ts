import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const initialPassword = process.env.ADMIN_INITIAL_PASSWORD;

  if (!email || !email.includes("@")) {
    throw new Error(
      "Set ADMIN_EMAIL in .env before running npm run seed:admin.",
    );
  }

  const existing = await prisma.user.findUnique({ where: { email } });

  if (existing) {
    await prisma.user.update({
      where: { id: existing.id },
      data: {
        role: "ADMIN",
        adminRole: "OWNER",
        emailVerifiedAt: existing.emailVerifiedAt ?? new Date(),
        isBanned: false,
        suspendedUntil: null,
        suspensionReason: null,
        failedLoginCount: 0,
        lockedUntil: null,
      },
    });
    console.log(`Promoted existing account to ADMIN: ${email}`);
    console.log("Use the normal login page. Password was not changed.");
    return;
  }

  if (!initialPassword || initialPassword.length < 8) {
    throw new Error(
      "No account exists for ADMIN_EMAIL. Set ADMIN_INITIAL_PASSWORD (8+ chars) to create the first admin.",
    );
  }

  const passwordHash = await bcrypt.hash(initialPassword, 10);
  await prisma.user.create({
    data: {
      name: "itakitaa admin",
      email,
      passwordHash,
      phone: null,
      role: "ADMIN",
      adminRole: "OWNER",
      emailVerifiedAt: new Date(),
    },
  });

  console.log(`Created ADMIN account: ${email}`);
  console.log(
    "Log in, then use the Forgot password flow to set your own password. Remove ADMIN_INITIAL_PASSWORD from .env afterwards.",
  );
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
