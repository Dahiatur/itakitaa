import type { Metadata } from "next";
import { RegisterForm } from "@/components/auth/RegisterForm";

export const metadata: Metadata = { title: "Create account" };

export default function RegisterPage({
  searchParams,
}: {
  searchParams: { role?: string };
}) {
  return (
    <RegisterForm
      initialRole={searchParams.role === "tutor" ? "TUTOR" : "STUDENT"}
    />
  );
}
