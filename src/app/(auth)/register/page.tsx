import type { Metadata } from "next";
import { RegisterForm } from "@/components/auth/RegisterForm";

export const metadata: Metadata = { title: "Create account" };

export default async function RegisterPage(props: {
  searchParams: Promise<{ role?: string }>;
}) {
  const searchParams = await props.searchParams;
  return (
    <RegisterForm
      initialRole={searchParams.role === "tutor" ? "TUTOR" : "STUDENT"}
    />
  );
}
