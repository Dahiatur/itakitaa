import { isUniversityEmail } from "@/config/universities";
import {
  MAX_HOURLY_RATE,
  MIN_BIO_LENGTH,
  MIN_HOURLY_RATE,
} from "@/lib/validation/tutor";

export type TutorStatusValue =
  | "DRAFT"
  | "PENDING_REVIEW"
  | "APPROVED"
  | "REJECTED"
  | "SUSPENDED";

export type TutorReadinessInput = {
  bio: string;
  hourlyRate: number;
  courses: string[];
  demoVideoKey: string | null;
  photoKey: string | null;
  meetLink: string | null;
  email: string;
  emailVerified: boolean;
};

export const EDITABLE_TUTOR_STATUSES: TutorStatusValue[] = [
  "DRAFT",
  "REJECTED",
];

export function canEditTutorProfile(status: TutorStatusValue): boolean {
  return EDITABLE_TUTOR_STATUSES.includes(status);
}

export function canSubmitTutorProfile(status: TutorStatusValue): boolean {
  return EDITABLE_TUTOR_STATUSES.includes(status);
}

/**
 * The single source of truth for "may this profile go live?". Returns warm,
 * actionable blockers. Used on submit, in the owner page, and before approval.
 */
export function getTutorApprovalBlockers(
  input: TutorReadinessInput,
): string[] {
  const blockers: string[] = [];

  if (!input.photoKey) {
    blockers.push("Add a clear profile photo.");
  }

  if (!input.bio || input.bio.trim().length < MIN_BIO_LENGTH) {
    blockers.push("Write a short bio so students know how you teach.");
  }

  if (!input.courses || input.courses.filter(Boolean).length < 1) {
    blockers.push("Add at least one course you can teach.");
  }

  if (!input.demoVideoKey) {
    blockers.push("Upload a short demo video.");
  }

  if (!input.meetLink) {
    blockers.push("Add your personal Google Meet link.");
  }

  if (
    !Number.isInteger(input.hourlyRate) ||
    input.hourlyRate < MIN_HOURLY_RATE ||
    input.hourlyRate > MAX_HOURLY_RATE
  ) {
    blockers.push("Set an hourly rate between ৳150 and ৳350.");
  }

  if (!input.emailVerified) {
    blockers.push("Verify your email address first.");
  } else if (!isUniversityEmail(input.email)) {
    blockers.push(
      "Your account email needs to be a verified university address.",
    );
  }

  return blockers;
}

export function isTutorProfileComplete(input: TutorReadinessInput): boolean {
  return getTutorApprovalBlockers(input).length === 0;
}

/**
 * D097: shown to admins only. Kept out of the blockers above, which the tutor
 * sees when sending a profile.
 */
export const BIO_PHONE_MESSAGE =
  "The bio has a phone number in it. Ask the tutor to remove it before approving.";
