import { UNIVERSITIES } from "@/config/universities";

/** Common department abbreviations, spelled out for display. */
const DEPARTMENT_NAMES: Record<string, string> = {
  CSE: "Computer Science and Engineering",
  CS: "Computer Science",
  EEE: "Electrical and Electronic Engineering",
  ECE: "Electrical and Computer Engineering",
  ETE: "Electronics and Telecommunication Engineering",
  ME: "Mechanical Engineering",
  CE: "Civil Engineering",
  IPE: "Industrial and Production Engineering",
  CHE: "Chemical Engineering",
  ARCH: "Architecture",
  BBA: "Business Administration",
  MBA: "Business Administration",
  ECO: "Economics",
  ENG: "English",
  MATH: "Mathematics",
  PHY: "Physics",
  CHEM: "Chemistry",
  PHARM: "Pharmacy",
};

/** "CSE" → "Computer Science and Engineering"; anything else stays as typed. */
export function departmentDisplayName(department: string | null): string | null {
  const trimmed = department?.trim();
  if (!trimmed) return null;
  return DEPARTMENT_NAMES[trimmed.toUpperCase()] ?? trimmed;
}

/** Full university name → its short name ("BUET"), or the name as given. */
export function universityShortName(university: string | null): string | null {
  const trimmed = university?.trim();
  if (!trimmed) return null;
  const match = UNIVERSITIES.find(
    (u) => u.name.toLowerCase() === trimmed.toLowerCase(),
  );
  return match?.shortName ?? trimmed;
}

/** "BUET (Year 4)", "BUET", or "Year 4". */
export function universityYearLabel(
  university: string | null,
  year: number | null,
): string | null {
  const short = universityShortName(university);
  if (short && year) return `${short} (Year ${year})`;
  if (short) return short;
  return year ? `Year ${year}` : null;
}
