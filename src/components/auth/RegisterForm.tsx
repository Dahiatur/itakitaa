"use client";

import Link from "next/link";
import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { AuthCard } from "@/components/auth/AuthCard";
import { GoogleButton, OrDivider } from "@/components/auth/GoogleButton";
import { postJson } from "@/lib/client-api";

type Role = "STUDENT" | "TUTOR";
type Gender = "MALE" | "FEMALE" | "OTHER";

type RegisterResponse = {
  user: { id: string; email: string; name: string; role: string };
  verificationSent: boolean;
};

export function RegisterForm({
  initialRole,
  googleEnabled = false,
  initialReferralCode,
}: {
  initialRole: Role;
  googleEnabled?: boolean;
  /** From an invite link, /register?ref=CODE (D070). */
  initialReferralCode?: string;
}) {
  const router = useRouter();
  const [role, setRole] = useState<Role>(initialRole);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [gender, setGender] = useState<Gender | "">("");
  const [department, setDepartment] = useState("");
  const [year, setYear] = useState("");
  const [referralCode, setReferralCode] = useState(initialReferralCode ?? "");
  const [showReferral, setShowReferral] = useState(Boolean(initialReferralCode));
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setFormError(null);
    setFieldErrors({});

    const result = await postJson<RegisterResponse>("/api/auth/register", {
      role,
      name,
      email,
      password,
      phone,
      gender: role === "TUTOR" ? gender || undefined : undefined,
      department: role === "TUTOR" ? department : undefined,
      year: role === "TUTOR" && year ? Number(year) : undefined,
      referralCode: role === "STUDENT" && referralCode ? referralCode : undefined,
    });

    if (!result.ok) {
      setFormError(result.error.message);
      setFieldErrors(result.error.fields ?? {});
      setSubmitting(false);
      return;
    }

    const signedIn = await signIn("credentials", {
      email,
      password,
      redirect: false,
    });

    if (!signedIn || signedIn.error) {
      router.push("/login?registered=1");
      return;
    }

    router.push("/dashboard");
    router.refresh();
  }

  return (
    <AuthCard
      title="Create your account"
      subtitle={
        role === "TUTOR"
          ? "It takes about a minute. Verify your email, then complete your profile."
          : "It takes about a minute. Verify your email and you can start booking."
      }
      footer={
        <p>
          Already have an account?{" "}
          <Link href="/login" className="font-semibold text-brand">
            Log in
          </Link>
        </p>
      }
    >
      <div className="mb-5 grid grid-cols-2 gap-2 rounded-xl border border-line bg-cream p-1">
        <button
          type="button"
          onClick={() => setRole("STUDENT")}
          className={`rounded-lg px-3 py-2 text-sm font-semibold transition ${
            role === "STUDENT"
              ? "bg-white text-ink shadow-xs"
              : "text-muted hover:text-ink"
          }`}
        >
          I&apos;m a student
        </button>
        <button
          type="button"
          onClick={() => setRole("TUTOR")}
          className={`rounded-lg px-3 py-2 text-sm font-semibold transition ${
            role === "TUTOR"
              ? "bg-white text-ink shadow-xs"
              : "text-muted hover:text-ink"
          }`}
        >
          I want to tutor
        </button>
      </div>

      {googleEnabled ? (
        <>
          <GoogleButton />
          <OrDivider />
        </>
      ) : null}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {formError ? <div className="error-box">{formError}</div> : null}

        <div>
          <label htmlFor="name" className="label">
            Full name
          </label>
          <input
            id="name"
            className="field"
            value={name}
            onChange={(event) => setName(event.target.value)}
            autoComplete="name"
            autoCapitalize="words"
            enterKeyHint="next"
            placeholder="Rafiul Islam"
            required
          />
          {fieldErrors.name ? (
            <p className="mt-1 text-sm text-danger">{fieldErrors.name}</p>
          ) : null}
        </div>

        <div>
          <label htmlFor="email" className="label">
            Email
          </label>
          <input
            id="email"
            type="email"
            className="field"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
            inputMode="email"
            autoCapitalize="none"
            spellCheck={false}
            enterKeyHint="next"
            placeholder={
              role === "TUTOR" ? "you@student.sust.edu" : "you@example.com"
            }
            required
          />
          {role === "TUTOR" ? (
            <p className="mt-1 text-xs leading-5 text-muted">
              Please use your university email. It confirms to students that
              you study there.
            </p>
          ) : null}
          {fieldErrors.email ? (
            <p className="mt-1 text-sm text-danger">{fieldErrors.email}</p>
          ) : null}
        </div>

        <div>
          <label htmlFor="phone" className="label">
            Mobile number
          </label>
          <input
            id="phone"
            type="tel"
            className="field"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            autoComplete="tel"
            inputMode="tel"
            enterKeyHint="next"
            placeholder="01XXXXXXXXX"
            required
          />
          <p className="mt-1 text-xs leading-5 text-muted">
            Used only to contact you about a session or a refund.
          </p>
          {fieldErrors.phone ? (
            <p className="mt-1 text-sm text-danger">{fieldErrors.phone}</p>
          ) : null}
        </div>

        <div>
          <label htmlFor="password" className="label">
            Password
          </label>
          <input
            id="password"
            type="password"
            className="field"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="new-password"
            minLength={8}
            enterKeyHint="done"
            placeholder="At least 8 characters"
            required
          />
          {fieldErrors.password ? (
            <p className="mt-1 text-sm text-danger">{fieldErrors.password}</p>
          ) : null}
        </div>

        {role === "STUDENT" ? (
          showReferral ? (
            <div>
              <label htmlFor="referralCode" className="label">
                Friend&apos;s invite code
              </label>
              <input
                id="referralCode"
                className="field uppercase"
                value={referralCode}
                onChange={(event) => setReferralCode(event.target.value)}
                autoComplete="off"
                autoCapitalize="characters"
                placeholder="e.g. RAFIQ-7K2Q"
              />
              <p className="mt-1 text-xs leading-5 text-muted">
                Takes money off your first session. Your friend gets the same
                once you&apos;ve had it.
              </p>
              {fieldErrors.referralCode ? (
                <p className="mt-1 text-sm text-danger">
                  {fieldErrors.referralCode}
                </p>
              ) : null}
            </div>
          ) : (
            <button
              type="button"
              className="text-sm font-semibold text-brand hover:text-brand-dark"
              onClick={() => setShowReferral(true)}
            >
              Have a friend&apos;s invite code?
            </button>
          )
        ) : null}

        {role === "TUTOR" ? (
          <div className="space-y-4 rounded-xl border border-line bg-cream/70 p-4">
            <p className="text-sm font-semibold">A little about your studies</p>

            <div>
              <label htmlFor="gender" className="label">
                Gender
              </label>
              <select
                id="gender"
                className="field"
                value={gender}
                onChange={(event) =>
                  setGender(event.target.value as Gender | "")
                }
                required
              >
                <option value="">Select one</option>
                <option value="FEMALE">Female</option>
                <option value="MALE">Male</option>
                <option value="OTHER">Other</option>
              </select>
              <p className="mt-1 text-xs leading-5 text-muted">
                Used only for the male or female tutor filter in search. It is
                never shown on your profile.
              </p>
              {fieldErrors.gender ? (
                <p className="mt-1 text-sm text-danger">{fieldErrors.gender}</p>
              ) : null}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="department" className="label">
                  Department
                </label>
                <input
                  id="department"
                  className="field"
                  value={department}
                  onChange={(event) => setDepartment(event.target.value)}
                  placeholder="EEE"
                  required
                />
                {fieldErrors.department ? (
                  <p className="mt-1 text-sm text-danger">
                    {fieldErrors.department}
                  </p>
                ) : null}
              </div>

              <div>
                <label htmlFor="year" className="label">
                  Year
                </label>
                <select
                  id="year"
                  className="field"
                  value={year}
                  onChange={(event) => setYear(event.target.value)}
                  required
                >
                  <option value="">Select</option>
                  <option value="1">1st year</option>
                  <option value="2">2nd year</option>
                  <option value="3">3rd year</option>
                  <option value="4">4th year</option>
                  <option value="5">5th year</option>
                  <option value="6">6th year</option>
                </select>
                {fieldErrors.year ? (
                  <p className="mt-1 text-sm text-danger">{fieldErrors.year}</p>
                ) : null}
              </div>
            </div>
          </div>
        ) : null}

        <button
          type="submit"
          className="btn-primary w-full"
          disabled={submitting}
        >
          {submitting ? "Creating your account…" : "Create account"}
        </button>

        <p className="text-center text-xs leading-5 text-muted">
          By creating an account you agree to our{" "}
          <Link
            href="/policies/academic-integrity"
            className="font-semibold text-brand hover:text-brand-dark"
          >
            Academic Integrity Policy
          </Link>
          ,{" "}
          <Link
            href="/policies/terms"
            className="font-semibold text-brand hover:text-brand-dark"
          >
            Terms
          </Link>
          , and{" "}
          <Link
            href="/policies/privacy"
            className="font-semibold text-brand hover:text-brand-dark"
          >
            Privacy Policy
          </Link>
          .
        </p>
      </form>
    </AuthCard>
  );
}
