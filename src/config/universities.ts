export type University = {
  name: string;
  shortName: string;
  domains: string[];
};

/**
 * Known university domains. Any other .edu.bd / .ac.bd address is accepted
 * but lands in the admin verification queue as "Other university".
 */
export const UNIVERSITIES: University[] = [
  {
    name: "Shahjalal University of Science and Technology",
    shortName: "SUST",
    domains: ["sust.edu", "student.sust.edu"],
  },
  {
    name: "Bangladesh University of Engineering and Technology",
    shortName: "BUET",
    domains: ["buet.ac.bd", "student.buet.ac.bd"],
  },
  {
    name: "University of Dhaka",
    shortName: "DU",
    domains: ["du.ac.bd", "student.du.ac.bd"],
  },
  {
    name: "Chittagong University of Engineering and Technology",
    shortName: "CUET",
    domains: ["cuet.ac.bd", "student.cuet.ac.bd"],
  },
  {
    name: "Rajshahi University of Engineering and Technology",
    shortName: "RUET",
    domains: ["ruet.ac.bd", "student.ruet.ac.bd"],
  },
  {
    name: "Khulna University of Engineering and Technology",
    shortName: "KUET",
    domains: ["kuet.ac.bd", "student.kuet.ac.bd"],
  },
  {
    name: "Jahangirnagar University",
    shortName: "JU",
    domains: ["juniv.edu"],
  },
  {
    name: "Islamic University of Technology",
    shortName: "IUT",
    domains: ["iut-dhaka.edu"],
  },
  {
    name: "BRAC University",
    shortName: "BRACU",
    domains: ["bracu.ac.bd", "g.bracu.ac.bd"],
  },
  {
    name: "North South University",
    shortName: "NSU",
    domains: ["northsouth.edu"],
  },
  {
    name: "American International University-Bangladesh",
    shortName: "AIUB",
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
