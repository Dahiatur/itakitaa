/**
 * The subjects that get their own public landing page (D073).
 *
 * This list is curated on purpose. Google's spam policy treats pages generated
 * from every search phrase as doorway pages, so we only publish pages for
 * subjects we describe in our own words, and only ask search engines to index
 * one once real tutors teach it (see `MIN_TUTORS_TO_INDEX`).
 *
 * A course belongs to a subject when its name contains one of the keywords
 * (whole words, any case) or its course code starts with one of the prefixes
 * ("EEE 101" → "EEE"). A course can belong to more than one subject.
 */
export type SeoSubject = {
  slug: string;
  /** Used in headings: "{name} tutors". */
  name: string;
  /** Short label for chips and breadcrumbs. */
  shortName: string;
  keywords: readonly string[];
  codePrefixes: readonly string[];
  /** Our own words about learning this subject here. Shown on the page. */
  intro: string;
  related: readonly string[];
};

/** Index a landing page only when at least this many real tutors are on it. */
export const MIN_TUTORS_TO_INDEX = 2;

/** Tutors shown on one landing page before "see everyone" links to search. */
export const LANDING_TUTOR_LIMIT = 24;

export const SEO_SUBJECTS: readonly SeoSubject[] = [
  {
    slug: "eee",
    name: "Electrical and Electronic Engineering",
    shortName: "EEE",
    keywords: [
      "circuit",
      "circuits",
      "electronic",
      "electronics",
      "signals and systems",
      "electromagnetic",
      "electrical machines",
      "power system",
      "control systems",
      "microprocessor",
      "microprocessors",
      "digital logic",
      "communication engineering",
    ],
    codePrefixes: ["EEE", "ETE", "ECE", "EE"],
    intro:
      "Circuits, electronics, signals and machines are where many EEE students first fall behind, because each course builds on the last. An EEE tutor here is a senior who has passed the same courses, often at your university, and can walk you through the method behind past exam questions.",
    related: ["physics", "mathematics", "computer-science"],
  },
  {
    slug: "computer-science",
    name: "Computer Science and Programming",
    shortName: "CSE",
    keywords: [
      "programming",
      "data structures",
      "algorithms",
      "algorithm",
      "database",
      "computer networks",
      "operating systems",
      "software engineering",
      "object oriented",
      "discrete mathematics",
      "computer architecture",
    ],
    codePrefixes: ["CSE", "CSC", "CS", "CIS"],
    intro:
      "Programming clicks faster when someone watches you write code and points at the line that breaks. CSE tutors here are seniors who have finished these courses and can help with lab tasks, data structures and algorithm problems before a quiz or term final.",
    related: ["mathematics", "eee", "statistics"],
  },
  {
    slug: "mathematics",
    name: "Mathematics",
    shortName: "Maths",
    keywords: [
      "calculus",
      "linear algebra",
      "differential equations",
      "complex variables",
      "engineering mathematics",
      "mathematics",
      "matrices",
      "vector analysis",
    ],
    codePrefixes: ["MATH", "MAT"],
    intro:
      "University maths moves fast: calculus, linear algebra and differential equations all assume the previous chapter is solid. A maths tutor here works through problems with you step by step, so you can solve the next one on your own.",
    related: ["physics", "statistics", "eee"],
  },
  {
    slug: "physics",
    name: "Physics",
    shortName: "Physics",
    keywords: ["physics", "electromagnetism", "optics", "waves and oscillations", "modern physics"],
    codePrefixes: ["PHY", "PHYS"],
    intro:
      "First-year physics catches out a lot of engineering and science students. Physics tutors here are seniors who passed these courses recently and know which derivations and numericals come up in exams.",
    related: ["mathematics", "eee", "mechanical-engineering"],
  },
  {
    slug: "chemistry",
    name: "Chemistry",
    shortName: "Chemistry",
    keywords: ["chemistry"],
    codePrefixes: ["CHEM"],
    intro:
      "Chemistry tutors here help with first-year and departmental chemistry courses: reactions, physical chemistry numericals and lab reports, explained by a senior who has taken the same course.",
    related: ["physics", "mathematics"],
  },
  {
    slug: "statistics",
    name: "Statistics and Probability",
    shortName: "Statistics",
    keywords: ["statistics", "probability", "statistical"],
    codePrefixes: ["STAT", "STA"],
    intro:
      "Statistics shows up in engineering, business and science degrees alike. A statistics tutor here helps you see which test or distribution a question needs, then works the numbers through with you.",
    related: ["mathematics", "economics", "business"],
  },
  {
    slug: "mechanical-engineering",
    name: "Mechanical Engineering",
    shortName: "ME",
    keywords: [
      "thermodynamics",
      "fluid mechanics",
      "engineering mechanics",
      "strength of materials",
      "engineering drawing",
      "machine design",
      "heat transfer",
    ],
    codePrefixes: ["ME", "MPE", "IPE"],
    intro:
      "Mechanics, thermodynamics and fluids are heavy on numericals and free-body diagrams. Mechanical engineering tutors here are seniors who can show you how they set each problem up, not only the final answer.",
    related: ["physics", "mathematics", "civil-engineering"],
  },
  {
    slug: "civil-engineering",
    name: "Civil Engineering",
    shortName: "CE",
    keywords: ["structural analysis", "surveying", "concrete", "geotechnical", "transportation engineering", "hydraulics"],
    codePrefixes: ["CE", "CEE"],
    intro:
      "Civil engineering tutors here help with structures, surveying, concrete design and the maths behind them, taught by seniors who have taken the same courses and sat the same kind of exams.",
    related: ["mechanical-engineering", "mathematics", "physics"],
  },
  {
    slug: "accounting-finance",
    name: "Accounting and Finance",
    shortName: "Accounting",
    keywords: ["accounting", "finance", "financial", "auditing", "taxation"],
    codePrefixes: ["ACT", "ACC", "ACCT", "FIN"],
    intro:
      "Journal entries, ratios and cash-flow statements are easier with someone who has done hundreds of them. Accounting and finance tutors here are business seniors who can take you through exercises line by line.",
    related: ["economics", "business", "statistics"],
  },
  {
    slug: "economics",
    name: "Economics",
    shortName: "Economics",
    keywords: ["economics", "microeconomics", "macroeconomics", "econometrics"],
    codePrefixes: ["ECO", "ECON"],
    intro:
      "Economics tutors here help with micro, macro and the graphs and maths that come with them. Most are seniors who have taken the same course and know how its exams are set.",
    related: ["accounting-finance", "business", "statistics"],
  },
  {
    slug: "business",
    name: "Business Studies",
    shortName: "Business",
    keywords: ["business", "marketing", "principles of management", "human resource", "entrepreneurship"],
    codePrefixes: ["BUS", "MGT", "MKT", "BBA", "HRM"],
    intro:
      "Business tutors here help with BBA courses such as marketing, management and business statistics, including case write-ups and presentations, from seniors in the same programme.",
    related: ["accounting-finance", "economics", "english"],
  },
  {
    slug: "english",
    name: "English",
    shortName: "English",
    keywords: ["english", "writing", "communication skills", "ielts", "spoken english"],
    codePrefixes: ["ENG", "ENGL"],
    intro:
      "English tutors here help with university English courses, academic writing and IELTS preparation, one-on-one over Google Meet with a student who writes and speaks it well.",
    related: ["business"],
  },
];

export function findSubject(slug: string): SeoSubject | undefined {
  return SEO_SUBJECTS.find((subject) => subject.slug === slug);
}
