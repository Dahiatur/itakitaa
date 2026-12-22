import type { Metadata } from "next";
import { LoginForm } from "@/components/auth/LoginForm";
import { getGoogleAuthConfig } from "@/lib/env";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage(props: {
  searchParams: Promise<{ registered?: string; callbackUrl?: string; error?: string; ended?: string }>;
}) {
  const searchParams = await props.searchParams;
  return (
    <LoginForm
      registered={searchParams.registered === "1"}
      callbackUrl={searchParams.callbackUrl}
      googleEnabled={getGoogleAuthConfig() !== null}
      initialError={searchParams.error}
      adminSessionEnded={searchParams.ended === "admin"}
    />
  );
}
