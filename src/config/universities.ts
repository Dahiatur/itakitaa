export type University = {
  name: string;
  shortName: string;
  domains: string[];
  /** URL segment for its public landing page (D073). */
  slug: string;
  /** Where the campus is, shown on its landing page. */
  city: string;
};

/**
 * Known university domains. Any other .edu.bd / .ac.bd address is accepted
 * but lands in the admin verification queue as "Other university".
 */
export const UNIVERSITIES: University[] = [
  {
    name: "Shahjalal University of Science and Technology",
    shortName: "SUST",
    slug: "sust",
    city: "Sylhet",
    domains: ["sust.edu", "student.sust.edu"],
  },
  {
    name: "Bangladesh University of Engineering and Technology",
    shortName: "BUET",
    slug: "buet",
    city: "Dhaka",
    domains: ["buet.ac.bd", "student.buet.ac.bd"],
  },
  {
    name: "University of Dhaka",
    shortName: "DU",
    slug: "du",
    city: "Dhaka",
    domains: ["du.ac.bd", "student.du.ac.bd"],
  },
  {
    name: "Chittagong University of Engineering and Technology",
    shortName: "CUET",
    slug: "cuet",
    city: "Chattogram",
    domains: ["cuet.ac.bd", "student.cuet.ac.bd"],
  },
  {
    name: "Rajshahi University of Engineering and Technology",
    shortName: "RUET",
    slug: "ruet",
    city: "Rajshahi",
    domains: ["ruet.ac.bd", "student.ruet.ac.bd"],
  },
  {
    name: "Khulna University of Engineering and Technology",
    shortName: "KUET",
    slug: "kuet",
    city: "Khulna",
    domains: ["kuet.ac.bd", "student.kuet.ac.bd"],
  },
  {
    name: "Jahangirnagar University",
    shortName: "JU",
    slug: "ju",
    city: "Savar, Dhaka",
    domains: ["juniv.edu"],
  },
  {
    name: "Islamic University of Technology",
    shortName: "IUT",
    slug: "iut",
    city: "Gazipur",
    domains: ["iut-dhaka.edu"],
  },
  {
    name: "BRAC University",
    shortName: "BRACU",
    slug: "bracu",
    city: "Dhaka",
    domains: ["bracu.ac.bd", "g.bracu.ac.bd"],
  },
  {
    name: "North South University",
    shortName: "NSU",
    slug: "nsu",
    city: "Dhaka",
    domains: ["northsouth.edu"],
  },
  {
    name: "American International University-Bangladesh",
    shortName: "AIUB",
    slug: "aiub",
    city: "Dhaka",
    domains: ["aiub.edu"],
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
