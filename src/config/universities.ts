export type University = {
  name: string;
  shortName: string;
  domains: string[];
  /** URL segment for its public landing page (D073). */
  slug: string;
  /** Where the campus is, shown on its landing page. */
  city: string;
  /** Public (government) or private, for the search filter groups (D076). */
  kind: UniversityKind;
};

export type UniversityKind = "PUBLIC" | "PRIVATE";

/**
 * Known university domains. Any other .edu.bd / .ac.bd address is accepted
 * but lands in the admin verification queue as "Other university".
 */
export const UNIVERSITIES: University[] = [
  {
    name: "Shahjalal University of Science and Technology",
    shortName: "SUST",
    kind: "PUBLIC",
    slug: "sust",
    city: "Sylhet",
    domains: ["sust.edu", "student.sust.edu"],
  },
  {
    name: "Bangladesh University of Engineering and Technology",
    shortName: "BUET",
    kind: "PUBLIC",
    slug: "buet",
    city: "Dhaka",
    domains: ["buet.ac.bd", "student.buet.ac.bd"],
  },
  {
    name: "University of Dhaka",
    shortName: "DU",
    kind: "PUBLIC",
    slug: "du",
    city: "Dhaka",
    domains: ["du.ac.bd", "student.du.ac.bd"],
  },
  {
    name: "Chittagong University of Engineering and Technology",
    shortName: "CUET",
    kind: "PUBLIC",
    slug: "cuet",
    city: "Chattogram",
    domains: ["cuet.ac.bd", "student.cuet.ac.bd"],
  },
  {
    name: "Rajshahi University of Engineering and Technology",
    shortName: "RUET",
    kind: "PUBLIC",
    slug: "ruet",
    city: "Rajshahi",
    domains: ["ruet.ac.bd", "student.ruet.ac.bd"],
  },
  {
    name: "Khulna University of Engineering and Technology",
    shortName: "KUET",
    kind: "PUBLIC",
    slug: "kuet",
    city: "Khulna",
    domains: ["kuet.ac.bd", "student.kuet.ac.bd"],
  },
  {
    name: "Jahangirnagar University",
    shortName: "JU",
    kind: "PUBLIC",
    slug: "ju",
    city: "Savar, Dhaka",
    domains: ["juniv.edu"],
  },
  {
    name: "Islamic University of Technology",
    shortName: "IUT",
    kind: "PUBLIC",
    slug: "iut",
    city: "Gazipur",
    domains: ["iut-dhaka.edu"],
  },
  {
    name: "BRAC University",
    shortName: "BRACU",
    kind: "PRIVATE",
    slug: "bracu",
    city: "Dhaka",
    domains: ["bracu.ac.bd", "g.bracu.ac.bd"],
  },
  {
    name: "North South University",
    shortName: "NSU",
    kind: "PRIVATE",
    slug: "nsu",
    city: "Dhaka",
    domains: ["northsouth.edu"],
  },
  {
    name: "American International University-Bangladesh",
    shortName: "AIUB",
    kind: "PRIVATE",
    slug: "aiub",
    city: "Dhaka",
    domains: ["aiub.edu"],
  },
  {
    name: "University of Rajshahi",
    shortName: "RU",
    slug: "ru",
    city: "Rajshahi",
    kind: "PUBLIC",
    domains: ["ru.ac.bd"],
  },
  {
    name: "University of Chittagong",
    shortName: "CU",
    slug: "cu",
    city: "Chattogram",
    kind: "PUBLIC",
    domains: ["cu.ac.bd"],
  },
  {
    name: "Khulna University",
    shortName: "KU",
    slug: "ku",
    city: "Khulna",
    kind: "PUBLIC",
    domains: ["ku.ac.bd"],
  },
  {
    name: "Jagannath University",
    shortName: "JnU",
    slug: "jnu",
    city: "Dhaka",
    kind: "PUBLIC",
    domains: ["jnu.ac.bd"],
  },
  {
    name: "Bangladesh Agricultural University",
    shortName: "BAU",
    slug: "bau",
    city: "Mymensingh",
    kind: "PUBLIC",
    domains: ["bau.edu.bd"],
  },
  {
    name: "Military Institute of Science and Technology",
    shortName: "MIST",
    slug: "mist",
    city: "Dhaka",
    kind: "PUBLIC",
    domains: ["mist.ac.bd"],
  },
  {
    name: "Bangladesh University of Professionals",
    shortName: "BUP",
    slug: "bup",
    city: "Dhaka",
    kind: "PUBLIC",
    domains: ["bup.edu.bd"],
  },
  {
    name: "East West University",
    shortName: "EWU",
    slug: "ewu",
    city: "Dhaka",
    kind: "PRIVATE",
    domains: ["ewubd.edu"],
  },
  {
    name: "Independent University, Bangladesh",
    shortName: "IUB",
    slug: "iub",
    city: "Dhaka",
    kind: "PRIVATE",
    domains: ["iub.edu.bd"],
  },
  {
    name: "United International University",
    shortName: "UIU",
    slug: "uiu",
    city: "Dhaka",
    kind: "PRIVATE",
    domains: ["uiu.ac.bd"],
  },
  {
    name: "Ahsanullah University of Science and Technology",
    shortName: "AUST",
    slug: "aust",
    city: "Dhaka",
    kind: "PRIVATE",
    domains: ["aust.edu"],
  },
  {
    name: "Daffodil International University",
    shortName: "DIU",
    slug: "diu",
    city: "Dhaka",
    kind: "PRIVATE",
    domains: ["diu.edu.bd"],
  },
  {
    name: "University of Liberal Arts Bangladesh",
    shortName: "ULAB",
    slug: "ulab",
    city: "Dhaka",
    kind: "PRIVATE",
    domains: ["ulab.edu.bd"],
  },
];

const FREE_EMAIL_DOMAINS = new Set([
  "gmail.com",
  "googlemail.com",
  "yahoo.com",
  "yahoo.co.uk",
  "outlook.com",
  "hotmail.com",
  "live.com",
  "icloud.com",
  "proton.me",
  "protonmail.com",
  "aol.com",
  "mail.com",
  "gmx.com",
]);

export function emailDomain(email: string): string {
  const at = email.lastIndexOf("@");
  if (at < 0) return "";
  return email.slice(at + 1).trim().toLowerCase();
}

export function findUniversityByDomain(domain: string): University | undefined {
  return UNIVERSITIES.find((university) =>
    university.domains.some(
      (candidate) => domain === candidate || domain.endsWith(`.${candidate}`),
    ),
  );
}

export function findUniversityBySlug(slug: string): University | undefined {
  return UNIVERSITIES.find((university) => university.slug === slug);
}

/** Profiles store the full name; older rows or fixtures may use the short name. */
export function findUniversityByName(name: string | null | undefined): University | undefined {
  const clean = name?.trim().toLowerCase();
  if (!clean) return undefined;
  return UNIVERSITIES.find(
    (university) =>
      university.name.toLowerCase() === clean || university.shortName.toLowerCase() === clean,
  );
}

export function isUniversityEmail(email: string): boolean {
  const domain = emailDomain(email);
  if (!domain || !domain.includes(".")) return false;
  if (FREE_EMAIL_DOMAINS.has(domain)) return false;
  if (findUniversityByDomain(domain)) return true;
  return domain.endsWith(".edu.bd") || domain.endsWith(".ac.bd");
}

export function suggestUniversityFromEmail(email: string): string | null {
  const domain = emailDomain(email);
  const match = findUniversityByDomain(domain);
  if (match) return match.name;
  if (domain.endsWith(".edu.bd") || domain.endsWith(".ac.bd")) {
    return "Other university";
  }
  return null;
}

/** Search filter values for "any public / any private university" (D076). */
export const UNIVERSITY_GROUPS: Array<{ value: string; label: string; kind: UniversityKind }> = [
  { value: "public", label: "Public university", kind: "PUBLIC" },
  { value: "private", label: "Private university", kind: "PRIVATE" },
];

export function findUniversityGroup(value: string) {
  return UNIVERSITY_GROUPS.find((group) => group.value === value.trim().toLowerCase());
}

/**
 * Every name a tutor profile may store for a university of this kind: full
 * names, plus short names for older rows (see findUniversityByName).
 */
export function universityNamesOfKind(kind: UniversityKind): string[] {
  return UNIVERSITIES.filter((university) => university.kind === kind).flatMap(
    (university) => [university.name, university.shortName],
  );
}

/** Whether a stored university name passes the search filter value. */
export function matchesUniversityFilter(stored: string | null | undefined, filter: string): boolean {
  if (!filter) return true;
  const group = findUniversityGroup(filter);
  if (group) return findUniversityByName(stored)?.kind === group.kind;
  return stored === filter;
}
