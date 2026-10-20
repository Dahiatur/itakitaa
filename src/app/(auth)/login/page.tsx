import type { Metadata } from "next";
import { LoginForm } from "@/components/auth/LoginForm";

export const metadata: Metadata = { title: "Log in" };

export default function LoginPage({
  searchParams,
}: {
  searchParams: { registered?: string; callbackUrl?: string };
}) {
  return (
    <LoginForm
      registered={searchParams.registered === "1"}
      callbackUrl={searchParams.callbackUrl}
    />
  );
}
