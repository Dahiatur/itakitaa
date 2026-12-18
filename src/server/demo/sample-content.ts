/**
 * Sample content for preview deployments only (D052).
 *
 * Preview and production share one database, so sample tutors can't be
 * seeded there. Instead, when SAMPLE_CONTENT=on and the deployment is not
 * production, the public read services return these fixtures. Nothing here is
 * written to the database, nothing can be booked, and a banner on every page
 * says the content is sample data. Production always ignores the flag.
 */
import { COHORT_COMMISSION_PERCENT } from "@/config/payments";
import { COHORT_RULES } from "@/config/cohorts";
import { matchesUniversityFilter } from "@/config/universities";
import {
  cohortFillState,
  fullClassGross,
  seatPriceAt,
  seatPriceStepFor,
} from "@/lib/cohorts";
import { matchesTutorQuery, paginateRanked, type SearchFilters } from "@/lib/search";
import type { CourseShowcaseItem } from "@/lib/home";
import { rankCourseShowcase } from "@/lib/home";
import type { LandingStats } from "@/lib/landing";
import type { PublicCohort } from "@/server/services/cohort-service";
import type { ReviewHighlight } from "@/server/services/landing-service";
import type {
  PublicTutorProfile,
  PublicTutorSearchResult,
  SearchTutorsResult,
} from "@/server/services/search-service";

export const SAMPLE_ID_PREFIX = "sample_";

/**
 * The environment default for sample content: on when SAMPLE_CONTENT=on.
 * Since D059 the admin settings centre can override it without a redeploy
 * (`features.sampleContent`); pages read the live value through
 * `isSampleContentOn` in `@/server/settings-cache`. Farhan turned it on for
 * production (2026-12-11) to demo the project; turn it off at launch, because
 * it replaces real tutors, classes and reviews on public pages.
 */
export function isSampleContentEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.SAMPLE_CONTENT === "on";
}

export function isSampleId(id: string | null | undefined): boolean {
  return Boolean(id?.startsWith(SAMPLE_ID_PREFIX));
}

type SampleTutor = PublicTutorProfile & { female: boolean };

type Review = { rating: number; comment: string; course: string; by: string; daysAgo: number };

function tutor(input: {
  key: string;
  name: string;
  female: boolean;
  university: string;
  department: string;
  year: number;
  rate: number;
  courses: Array<[string, string | null]>;
  bio: string;
  sessions: number;
  reviews: Review[];
}): SampleTutor {
  const ratings = input.reviews.map((r) => r.rating);
  const ratingCount = ratings.length;
  const ratingAvg = ratingCount ? ratings.reduce((a, b) => a + b, 0) / ratingCount : 0;
  return {
    id: `${SAMPLE_ID_PREFIX}${input.key}`,
    slug: `sample-${input.key}`,
    name: input.name,
    female: input.female,
    university: input.university,
    department: input.department,
    year: input.year,
    photoUrl: null,
    bio: input.bio,
    hourlyRate: input.rate,
    courses: input.courses.map(([courseName, universityCode]) => ({ courseName, universityCode })),
    ratingAvg,
    ratingCount,
    sessionsCompleted: input.sessions,
    isNew: ratingCount === 0,
    videoUrl: null,
    reviews: input.reviews.map((r, i) => ({
      id: `${SAMPLE_ID_PREFIX}${input.key}_r${i}`,
      rating: r.rating,
      comment: r.comment,
      createdAt: new Date(Date.now() - r.daysAgo * 86_400_000),
      courseName: r.course,
      reviewerName: r.by,
    })),
  };
}

const SUST = "Shahjalal University of Science and Technology";
const BUET = "Bangladesh University of Engineering and Technology";
const DU = "University of Dhaka";
const NSU = "North South University";
const BRACU = "BRAC University";
const CUET = "Chittagong University of Engineering and Technology";
const JU = "Jahangirnagar University";
const IUT = "Islamic University of Technology";

export const SAMPLE_TUTORS: SampleTutor[] = [
  tutor({
    key: "nabila",
    name: "Nabila Chowdhury",
    female: true,
    university: SUST,
    department: "EEE",
    year: 4,
    rate: 300,
    courses: [
      ["Electrical Circuits I", "EEE 101"],
      ["Signals and Systems", "EEE 301"],
      ["Electronics I", "EEE 203"],
    ],
    bio: "Final-year EEE student. I scored A+ in Circuits and Signals and have helped juniors with both for two years. I start with the concepts, then we work through past questions together until the method is clear.",
    sessions: 46,
    reviews: [
      { rating: 5, comment: "Explained Thevenin and Norton in a way that finally made sense. We solved four past questions and I could do the fifth on my own.", course: "Electrical Circuits I", by: "Tahmid R.", daysAgo: 6 },
      { rating: 5, comment: "Very patient and well prepared. She had the previous year's questions ready before the session started.", course: "Signals and Systems", by: "Sadia I.", daysAgo: 19 },
      { rating: 4, comment: "Helpful session on convolution. Would have liked a little more time on Fourier series, but I'll book again.", course: "Signals and Systems", by: "Arif H.", daysAgo: 33 },
    ],
  }),
  tutor({
    key: "rahat",
    name: "Rahat Kabir",
    female: false,
    university: BUET,
    department: "CSE",
    year: 3,
    rate: 350,
    courses: [
      ["Data Structures", "CSE 201"],
      ["Algorithms", "CSE 207"],
      ["Discrete Mathematics", "CSE 103"],
      ["Programming in C", "CSE 105"],
    ],
    bio: "CSE student and competitive programmer. I teach data structures and algorithms with plenty of dry runs and diagrams, so you understand why a solution works, not just what to write.",
    sessions: 62,
    reviews: [
      { rating: 5, comment: "The best explanation of dynamic programming I've had. He broke every problem into small steps.", course: "Algorithms", by: "Nafis A.", daysAgo: 4 },
      { rating: 5, comment: "Cleared up linked lists and trees in one session. Clear, calm and to the point.", course: "Data Structures", by: "Mehjabin K.", daysAgo: 12 },
      { rating: 5, comment: "Went through graph traversal with diagrams. My lab test went much better after this.", course: "Algorithms", by: "Sakib M.", daysAgo: 27 },
      { rating: 4, comment: "Good session on proofs by induction. Fast-paced, so come with specific questions.", course: "Discrete Mathematics", by: "Rifat S.", daysAgo: 41 },
    ],
  }),
  tutor({
    key: "farzana",
    name: "Farzana Akter",
    female: true,
    university: DU,
    department: "Mathematics",
    year: 4,
    rate: 250,
    courses: [
      ["Calculus I", "MATH 101"],
      ["Linear Algebra", "MATH 203"],
      ["Engineering Mathematics", null],
    ],
    bio: "Mathematics student at Dhaka University. I help first- and second-year students with calculus and linear algebra, focusing on exam technique and the questions that come up every year.",
    sessions: 38,
    reviews: [
      { rating: 5, comment: "Eigenvalues finally make sense. She showed me a simple way to check my answers.", course: "Linear Algebra", by: "Jannat F.", daysAgo: 8 },
      { rating: 5, comment: "Clear and organised. We covered integration techniques I had been avoiding all semester.", course: "Calculus I", by: "Ayan D.", daysAgo: 22 },
      { rating: 4, comment: "Very good explanations and useful practice sheets.", course: "Engineering Mathematics", by: "Labib H.", daysAgo: 37 },
    ],
  }),
  tutor({
    key: "tanvir",
    name: "Tanvir Ahmed",
    female: false,
    university: NSU,
    department: "BBA",
    year: 4,
    rate: 280,
    courses: [
      ["Financial Accounting", "ACT 201"],
      ["Principles of Economics", "ECO 101"],
      ["Business Statistics", "BUS 172"],
    ],
    bio: "BBA student majoring in finance. I break down accounting and statistics into simple, repeatable steps and share the formats that save time in exams.",
    sessions: 29,
    reviews: [
      { rating: 5, comment: "Made journal entries and adjustments easy to follow. Great for exam prep.", course: "Financial Accounting", by: "Raisa T.", daysAgo: 10 },
      { rating: 4, comment: "Helpful on hypothesis testing. He explained when to use each test.", course: "Business Statistics", by: "Imran B.", daysAgo: 25 },
      { rating: 5, comment: "Good examples from real companies. The session went by quickly.", course: "Principles of Economics", by: "Nusaiba A.", daysAgo: 44 },
    ],
  }),
  tutor({
    key: "maliha",
    name: "Maliha Rahman",
    female: true,
    university: BRACU,
    department: "CSE",
    year: 3,
    rate: 300,
    courses: [
      ["Computer Networks", "CSE 421"],
      ["Database Systems", "CSE 370"],
      ["Operating Systems", "CSE 321"],
      ["Data Structures", "CSE 220"],
    ],
    bio: "CSE student at BRAC University. I enjoy making networking and database concepts practical, with small examples you can try on your own laptop.",
    sessions: 24,
    reviews: [
      { rating: 5, comment: "Subnetting finally clicked. She gave me a quick method that works every time.", course: "Computer Networks", by: "Ishraq N.", daysAgo: 5 },
      { rating: 5, comment: "Normalisation and SQL joins explained with simple tables. Very helpful.", course: "Database Systems", by: "Proma S.", daysAgo: 18 },
      { rating: 4, comment: "Good overview of process scheduling before my quiz.", course: "Operating Systems", by: "Zarif A.", daysAgo: 30 },
    ],
  }),
  tutor({
    key: "shahriar",
    name: "Shahriar Hossain",
    female: false,
    university: CUET,
    department: "ME",
    year: 4,
    rate: 270,
    courses: [
      ["Engineering Mechanics", "ME 141"],
      ["Thermodynamics", "ME 201"],
      ["Fluid Mechanics", "ME 263"],
      ["Engineering Mathematics", null],
    ],
    bio: "Mechanical engineering student at CUET. I focus on free-body diagrams, unit checks and the standard problem types so you can approach any question with a plan.",
    sessions: 17,
    reviews: [
      { rating: 5, comment: "Truss problems are much clearer now. He drew every step.", course: "Engineering Mechanics", by: "Mahin R.", daysAgo: 9 },
      { rating: 4, comment: "Solid session on the first law. Good practice problems.", course: "Thermodynamics", by: "Tasnim J.", daysAgo: 28 },
    ],
  }),
  tutor({
    key: "anika",
    name: "Anika Tabassum",
    female: true,
    university: JU,
    department: "Physics",
    year: 3,
    rate: 220,
    courses: [
      ["Physics I", "PHY 101"],
      ["Physics II", "PHY 102"],
      ["Electromagnetism", null],
      ["Calculus I", "MATH 101"],
    ],
    bio: "Physics student at Jahangirnagar University. I help with first-year physics and electromagnetism, starting from the intuition and then moving on to the maths.",
    sessions: 12,
    reviews: [
      { rating: 5, comment: "Explained Gauss's law with simple pictures. Much less scary now.", course: "Electromagnetism", by: "Fahim K.", daysAgo: 14 },
      { rating: 5, comment: "Kind and very clear. We covered rotational motion in one hour.", course: "Physics I", by: "Ritu P.", daysAgo: 35 },
    ],
  }),
  tutor({
    key: "sabbir",
    name: "Sabbir Rahman",
    female: false,
    university: IUT,
    department: "EEE",
    year: 2,
    rate: 200,
    courses: [
      ["Digital Logic Design", "EEE 303"],
      ["Programming in C", "CSE 105"],
      ["Electrical Circuits I", "EEE 4181"],
    ],
    bio: "EEE student at IUT. I teach digital logic and C programming for beginners, with lots of small exercises and step-by-step debugging.",
    sessions: 3,
    reviews: [],
  }),
];

const sampleById = new Map(SAMPLE_TUTORS.map((t) => [t.id, t]));
const sampleBySlug = new Map(SAMPLE_TUTORS.map((t) => [t.slug, t]));

function toSearchResult(t: SampleTutor): PublicTutorSearchResult {
  const { reviews: _reviews, videoUrl: _videoUrl, female: _female, ...rest } = t;
  return rest;
}

function byQuality(a: SampleTutor, b: SampleTutor): number {
  return b.ratingCount * b.ratingAvg - a.ratingCount * a.ratingAvg || a.name.localeCompare(b.name);
}

export function sampleFeaturedTutors(limit: number): PublicTutorSearchResult[] {
  return [...SAMPLE_TUTORS].sort(byQuality).slice(0, limit).map(toSearchResult);
}

/** Every sample tutor, best first, for the subject and university pages (D073). */
export function sampleDiscoverableTutors(): PublicTutorSearchResult[] {
  return [...SAMPLE_TUTORS].sort(byQuality).map(toSearchResult);
}

export function sampleSearchTutors(filters: SearchFilters): SearchTutorsResult {
  const rows = SAMPLE_TUTORS.filter(
    (t) =>
      matchesTutorQuery(t, filters.q) &&
      matchesUniversityFilter(t.university, filters.university) &&
      (!filters.gender || (filters.gender === "FEMALE") === t.female) &&
      (filters.minPrice === null || t.hourlyRate >= filters.minPrice) &&
      (filters.maxPrice === null || t.hourlyRate <= filters.maxPrice),
  ).sort(byQuality);
  const page = paginateRanked(rows, filters.page);
  return { ...page, results: page.items.map(toSearchResult) };
}

export function sampleTutorBySlug(slug: string): PublicTutorProfile | null {
  const t = sampleBySlug.get(slug);
  if (!t) return null;
  const { female: _female, ...profile } = t;
  return profile;
}

export function sampleCourseShowcase(limit: number): CourseShowcaseItem[] {
  return rankCourseShowcase(
    SAMPLE_TUTORS.flatMap((t) => t.courses.map((c) => ({ courseName: c.courseName, tutorCount: 1 }))),
    limit,
  );
}

export function sampleReviewHighlights(limit: number): ReviewHighlight[] {
  return SAMPLE_TUTORS.flatMap((t) =>
    t.reviews.map((r) => ({
      id: r.id,
      rating: r.rating,
      comment: r.comment ?? "",
      courseName: r.courseName,
      reviewerName: r.reviewerName,
      tutorName: t.name,
      tutorSlug: t.slug,
      createdAt: r.createdAt,
    })),
  )
    .filter((r) => r.rating >= 4)
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .slice(0, limit)
    .map(({ createdAt: _createdAt, ...rest }) => rest);
}

export function sampleLandingStats(): LandingStats {
  const reviews = SAMPLE_TUTORS.flatMap((t) => t.reviews);
  return {
    tutorCount: SAMPLE_TUTORS.length,
    reviewCount: reviews.length,
    averageRating: reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length,
    completedSessions: SAMPLE_TUTORS.reduce((sum, t) => sum + t.sessionsCompleted, 0),
  };
}

type CohortSeed = {
  key: string;
  tutorKey: string;
  course: string;
  title: string;
  description: string;
  daysAhead: number;
  hour: number;
  duration: number;
  price: number;
  capacity: number;
  taken: number;
};

const COHORT_SEEDS: CohortSeed[] = [
  {
    key: "eee101-midterm",
    tutorKey: "nabila",
    course: "Electrical Circuits I",
    title: "EEE 101 midterm revision: KVL, KCL and network theorems",
    description:
      "A focused revision session before the midterm. We will cover KVL and KCL, nodal and mesh analysis, and Thevenin and Norton equivalents, then solve past midterm questions together.\n\nBring a calculator and any questions you are stuck on.",
    daysAhead: 4,
    hour: 20,
    duration: 60,
    price: 250,
    capacity: 8,
    taken: 5,
  },
  {
    key: "dsa-final",
    tutorKey: "rahat",
    course: "Data Structures",
    title: "Data Structures final prep: trees, heaps and graphs",
    description:
      "We will go through binary search trees, heaps and graph traversal with dry runs, then solve the question types that appear most often in finals.",
    daysAhead: 6,
    hour: 21,
    duration: 90,
    price: 300,
    capacity: 10,
    taken: 3,
  },
  {
    key: "calculus-integration",
    tutorKey: "farzana",
    course: "Calculus I",
    title: "Calculus I: integration techniques in one evening",
    description:
      "Substitution, integration by parts and partial fractions, with a clear method for choosing the right technique and plenty of practice.",
    daysAhead: 8,
    hour: 19,
    duration: 60,
    price: 200,
    capacity: 10,
    taken: 7,
  },
  {
    key: "networks-subnetting",
    tutorKey: "maliha",
    course: "Computer Networks",
    title: "Subnetting and IP addressing, start to finish",
    description:
      "A practical session on IPv4 addressing, subnet masks and CIDR. You will leave with a quick method you can use in the exam hall.",
    daysAhead: 10,
    hour: 20,
    duration: 60,
    price: 220,
    capacity: 6,
    taken: 2,
  },
];

function dhakaAt(daysAhead: number, hour: number): Date {
  const now = new Date();
  // Dhaka is UTC+6 with no daylight saving.
  const base = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + daysAhead, hour - 6);
  return new Date(base);
}

function toSampleCohort(seed: CohortSeed): PublicCohort {
  const t = sampleById.get(`${SAMPLE_ID_PREFIX}${seed.tutorKey}`)!;
  const startAt = dhakaAt(seed.daysAhead, seed.hour);
  const step = seatPriceStepFor(seed.price);
  const ladder = { basePrice: seed.price, step, baseSeats: COHORT_RULES.baseSeats };
  return {
    id: `${SAMPLE_ID_PREFIX}cohort_${seed.key}`,
    code: `SAMPLE-${seed.key.toUpperCase()}`,
    title: seed.title,
    description: seed.description,
    courseName: seed.course,
    university: t.university,
    startAt,
    endAt: new Date(startAt.getTime() + seed.duration * 60_000),
    durationMinutes: seed.duration,
    seatPrice: seed.price,
    seatPriceStep: step,
    capacity: seed.capacity,
    minSeats: COHORT_RULES.baseSeats,
    commissionPercent: COHORT_COMMISSION_PERCENT,
    status: "OPEN",
    cancellationNote: null,
    seats: { taken: seed.taken, paid: seed.taken, left: seed.capacity - seed.taken },
    fill: cohortFillState({ startAt, minSeats: COHORT_RULES.baseSeats, paid: seed.taken, now: new Date() }),
    nextSeatPrice: seatPriceAt({ ...ladder, seatNumber: seed.taken + 1 }),
    fullClassGross: fullClassGross({ ...ladder, capacity: seed.capacity }),
    tutor: { slug: t.slug, name: t.name, photoUrl: null, university: t.university },
  } as PublicCohort;
}

export function sampleOpenCohorts(options: { tutorId?: string; take?: number } = {}): PublicCohort[] {
  return COHORT_SEEDS.filter((seed) => !options.tutorId || `${SAMPLE_ID_PREFIX}${seed.tutorKey}` === options.tutorId)
    .map(toSampleCohort)
    .slice(0, options.take ?? 50);
}

export function sampleCohortByCode(code: string): PublicCohort | null {
  const seed = COHORT_SEEDS.find((s) => `SAMPLE-${s.key.toUpperCase()}` === code);
  return seed ? toSampleCohort(seed) : null;
}
