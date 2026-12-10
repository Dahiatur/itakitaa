"use client";

import Link from "next/link";
import { useState } from "react";
import { signOut } from "next-auth/react";
import { useRouter } from "next/navigation";
import { AuthCard } from "@/components/auth/AuthCard";
import { postJson } from "@/lib/client-api";
import { updateSession } from "@/lib/session-update";

type Role = "STUDENT" | "TUTOR";
type Gender = "MALE" | "FEMALE" | "OTHER";

/** Finishing a sign-up that started with Google (D053). */
export function GoogleSignupForm({
  email,
  initialName,
  canTutor,
  next,
}: {
  email: string;
  initialName: string;
  canTutor: boolean;
  next: string;
}) {
  const router = useRouter();
  const [role, setRole] = useState<Role>("STUDENT");
  const [name, setName] = useState(initialName);
  const [phone, setPhone] = useState("");
  const [gender, setGender] = useState<Gender | "">("");
  const [department, setDepartment] = useState("");
  const [year, setYear] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setFormError(null);
    setFieldErrors({});

    const result = await postJson<{ user: { id: string } }>(
      "/api/auth/google/complete",
      {
        role,
        name,
        phone,
        gender: role === "TUTOR" ? gender || undefined : undefined,
        department: role === "TUTOR" ? department : undefined,
        year: role === "TUTOR" && year ? Number(year) : undefined,
      },
    );

    if (!result.ok) {
      setFormError(result.error.message);
      setFieldErrors(result.error.fields ?? {});
      setSubmitting(false);
      return;
    }

    const session = await updateSession({ action: "completeGoogleSignup" });
    if (!session?.user?.id) {
      setFormError(
        "Your account is ready, but we couldn't log you in automatically. Please tap “Continue with Google” on the login page.",
      );
      setSubmitting(false);
      return;
    }

    router.push(`/login/continue?next=${encodeURIComponent(next)}`);
    router.refresh();
  }

  return (
    <AuthCard
      title="Almost there"
      subtitle={`You're signing up with ${email}. A few details and you're in.`}
      footer={
        <p>
          Not you?{" "}
          <button
            type="button"
            className="font-semibold text-brand"
            onClick={() => void signOut({ callbackUrl: "/register" })}
          >
            Use a different account
          </button>
        </p>
      }
    >
      {canTutor ? (
        <div className="mb-5 grid grid-cols-2 gap-2 rounded-xl border border-line bg-cream p-1">
          {(["STUDENT", "TUTOR"] as const).map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setRole(value)}
              className={`rounded-lg px-3 py-2 text-sm font-semibold transition ${
                role === value ? "bg-white text-ink shadow-xs" : "text-muted hover:text-ink"
              }`}
            >
              {value === "STUDENT" ? "I'm a student" : "I want to tutor"}
            </button>
          ))}
        </div>
      ) : (
        <p className="mb-5 text-sm leading-6 text-muted">
          Want to tutor? Tutors sign up with their university email, so log in to
          Google with that account instead.
        </p>
      )}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {formError ? <div className="error-box">{formError}</div> : null}
        {fieldErrors.role ? <div className="error-box">{fieldErrors.role}</div> : null}

        <div>
          <label htmlFor="g-name" className="label">
            Full name
          </label>
          <input
            id="g-name"
            className="field"
            value={name}
            onChange={(event) => setName(event.target.value)}
            autoComplete="name"
            autoCapitalize="words"
            required
          />
          {fieldErrors.name ? (
            <p className="mt-1 text-sm text-danger">{fieldErrors.name}</p>
          ) : null}
        </div>

        <div>
          <label htmlFor="g-phone" className="label">
            Mobile number
          </label>
          <input
            id="g-phone"
            type="tel"
            className="field"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            autoComplete="tel"
            inputMode="tel"
            placeholder="01XXXXXXXXX"
            required
          />
          <p className="mt-1 text-xs leading-5 text-muted">
            We use this for support and refunds.
          </p>
          {fieldErrors.phone ? (
            <p className="mt-1 text-sm text-danger">{fieldErrors.phone}</p>
          ) : null}
        </div>

        {role === "TUTOR" ? (
          <div className="space-y-4 rounded-xl border border-line bg-cream/70 p-4">
            <p className="text-sm font-semibold">A little about your studies</p>

            <div>
              <label htmlFor="g-gender" className="label">
                Gender
              </label>
              <select
                id="g-gender"
                className="field"
                value={gender}
                onChange={(event) => setGender(event.target.value as Gender | "")}
                required
              >
                <option value="">Select one</option>
                <option value="FEMALE">Female</option>
                <option value="MALE">Male</option>
                <option value="OTHER">Other</option>
              </select>
              {fieldErrors.gender ? (
                <p className="mt-1 text-sm text-danger">{fieldErrors.gender}</p>
              ) : null}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="g-department" className="label">
                  Department
                </label>
                <input
                  id="g-department"
                  className="field"
                  value={department}
                  onChange={(event) => setDepartment(event.target.value)}
                  placeholder="EEE"
                  required
                />
                {fieldErrors.department ? (
                  <p className="mt-1 text-sm text-danger">{fieldErrors.department}</p>
                ) : null}
              </div>

              <div>
                <label htmlFor="g-year" className="label">
                  Year
                </label>
                <select
                  id="g-year"
                  className="field"
                  value={year}
                  onChange={(event) => setYear(event.target.value)}
                  required
                >
                  <option value="">Select</option>
                  {[1, 2, 3, 4, 5, 6].map((value) => (
                    <option key={value} value={value}>
                      Year {value}
                    </option>
                  ))}
                </select>
                {fieldErrors.year ? (
                  <p className="mt-1 text-sm text-danger">{fieldErrors.year}</p>
                ) : null}
              </div>
            </div>
          </div>
        ) : null}

        <button type="submit" className="btn-primary w-full" disabled={submitting}>
          {submitting ? "Creating your account…" : "Create account"}
        </button>

        <p className="text-center text-xs leading-5 text-muted">
          By creating an account you agree to our{" "}
          <Link href="/policies/academic-integrity" className="font-semibold text-brand">
            Academic Integrity Policy
          </Link>
          ,{" "}
          <Link href="/policies/terms" className="font-semibold text-brand">
            Terms
          </Link>
          , and{" "}
          <Link href="/policies/privacy" className="font-semibold text-brand">
            Privacy Policy
          </Link>
          .
        </p>
      </form>
    </AuthCard>
  );
}
