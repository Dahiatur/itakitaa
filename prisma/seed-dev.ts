import "dotenv/config";
import { deflateSync } from "zlib";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { writeLocalObject } from "../src/server/storage/local";
import { UNIVERSITIES } from "../src/config/universities";

/**
 * Opt-in local seed for search and public-profile testing:
 *
 *   npm run seed:dev
 *
 * It refuses to run in production, uses @example.test emails, labels every
 * profile as dev seed data, and is safe to run repeatedly. Photos and demo
 * videos are tiny generated placeholders written to `.uploads` when the local
 * storage driver is active.
 */

const DEV_PASSWORD = "dev-seed-only-123";
const MEDIA_ROOT = "tutor-media";

type SeedGender = "FEMALE" | "MALE" | "OTHER";
type SeedStatus = "APPROVED" | "PENDING_REVIEW" | "REJECTED";

type SeedCourse = {
  name: string;
  code?: string;
};

type SeedTutor = {
  key: string;
  name: string;
  gender: SeedGender;
  university: string;
  department: string;
  year: number;
  rate: number;
  courses: SeedCourse[];
  ratingAvg: number;
  ratingCount: number;
  sessionsCompleted: number;
  sessionsCancelled: number;
  status: SeedStatus;
  rejectionReason?: string;
};

const SUST = "Shahjalal University of Science and Technology";
const BUET = "Bangladesh University of Engineering and Technology";
const DU = "University of Dhaka";
const CUET = "Chittagong University of Engineering and Technology";
const RUET = "Rajshahi University of Engineering and Technology";
const KUET = "Khulna University of Engineering and Technology";
const JU = "Jahangirnagar University";
const NSU = "North South University";
const BRACU = "BRAC University";
const IUT = "Islamic University of Technology";

const SEED_TUTORS: SeedTutor[] = [
  {
    key: "ayesha-rahman",
    name: "Ayesha Rahman",
    gender: "FEMALE",
    university: SUST,
    department: "EEE",
    year: 4,
    rate: 220,
    courses: [
      { name: "Electrical Circuits I", code: "EEE 101" },
      { name: "Electrical Circuits II", code: "EEE 102" },
      { name: "Signals and Systems", code: "EEE 203" },
    ],
    ratingAvg: 4.8,
    ratingCount: 12,
    sessionsCompleted: 18,
    sessionsCancelled: 1,
    status: "APPROVED",
  },
  {
    key: "tanvir-hasan",
    name: "Tanvir Hasan",
    gender: "MALE",
    university: SUST,
    department: "CSE",
    year: 3,
    rate: 200,
    courses: [
      { name: "Data Structures", code: "CSE 203" },
      { name: "Algorithms", code: "CSE 301" },
      { name: "Programming in C", code: "CSE 101" },
    ],
    ratingAvg: 4.6,
    ratingCount: 9,
    sessionsCompleted: 25,
    sessionsCancelled: 2,
    status: "APPROVED",
  },
  {
    key: "nusrat-jahan",
    name: "Nusrat Jahan",
    gender: "FEMALE",
    university: SUST,
    department: "EEE",
    year: 3,
    rate: 180,
    courses: [
      { name: "Engineering Mathematics", code: "MATH 101" },
      { name: "Linear Algebra", code: "MATH 201" },
      { name: "Electrical Circuits I", code: "EEE 101" },
    ],
    ratingAvg: 5,
    ratingCount: 4,
    sessionsCompleted: 8,
    sessionsCancelled: 0,
    status: "APPROVED",
  },
  {
    key: "rafiq-islam",
    name: "Rafiq Islam",
    gender: "MALE",
    university: BUET,
    department: "EEE",
    year: 4,
    rate: 300,
    courses: [
      { name: "Power System Analysis", code: "EEE 401" },
      { name: "Electrical Machines", code: "EEE 305" },
      { name: "Control Systems", code: "EEE 403" },
    ],
    ratingAvg: 4.9,
    ratingCount: 21,
    sessionsCompleted: 40,
    sessionsCancelled: 1,
    status: "APPROVED",
  },
  {
    key: "sumaiya-akter",
    name: "Sumaiya Akter",
    gender: "FEMALE",
    university: BUET,
    department: "CSE",
    year: 2,
    rate: 250,
    courses: [
      { name: "Object Oriented Programming", code: "CSE 201" },
      { name: "Database Systems", code: "CSE 303" },
      { name: "Data Structures", code: "CSE 203" },
    ],
    ratingAvg: 4.4,
    ratingCount: 7,
    sessionsCompleted: 12,
    sessionsCancelled: 2,
    status: "APPROVED",
  },
  {
    key: "arif-chowdhury",
    name: "Arif Chowdhury",
    gender: "MALE",
    university: DU,
    department: "Mathematics",
    year: 3,
    rate: 150,
    courses: [
      { name: "Calculus", code: "MATH 101" },
      { name: "Differential Equations", code: "MATH 202" },
      { name: "Linear Algebra", code: "MATH 201" },
    ],
    ratingAvg: 0,
    ratingCount: 0,
    sessionsCompleted: 0,
    sessionsCancelled: 0,
    status: "APPROVED",
  },
  {
    key: "farhana-yeasmin",
    name: "Farhana Yeasmin",
    gender: "FEMALE",
    university: DU,
    department: "Physics",
    year: 4,
    rate: 230,
    courses: [
      { name: "Physics", code: "PHY 101" },
      { name: "Electromagnetic Fields", code: "EEE 207" },
      { name: "Engineering Mathematics", code: "MATH 101" },
    ],
    ratingAvg: 4.7,
    ratingCount: 15,
    sessionsCompleted: 22,
    sessionsCancelled: 1,
    status: "APPROVED",
  },
  {
    key: "mehedi-hasan",
    name: "Mehedi Hasan",
    gender: "MALE",
    university: CUET,
    department: "Mechanical Engineering",
    year: 3,
    rate: 190,
    courses: [
      { name: "Thermodynamics", code: "ME 201" },
      { name: "Fluid Mechanics", code: "ME 203" },
      { name: "Engineering Mechanics", code: "ME 101" },
    ],
    ratingAvg: 4.2,
    ratingCount: 5,
    sessionsCompleted: 9,
    sessionsCancelled: 1,
    status: "APPROVED",
  },
  {
    key: "tania-sultana",
    name: "Tania Sultana",
    gender: "FEMALE",
    university: CUET,
    department: "EEE",
    year: 2,
    rate: 170,
    courses: [
      { name: "Digital Logic Design", code: "EEE 205" },
      { name: "Electronic Devices and Circuits", code: "EEE 201" },
      { name: "Electrical Circuits I", code: "EEE 101" },
    ],
    ratingAvg: 0,
    ratingCount: 0,
    sessionsCompleted: 0,
    sessionsCancelled: 0,
    status: "APPROVED",
  },
  {
    key: "sajid-karim",
    name: "Sajid Karim",
    gender: "MALE",
    university: RUET,
    department: "EEE",
    year: 4,
    rate: 270,
    courses: [
      { name: "Communication Engineering", code: "EEE 307" },
      { name: "Signals and Systems", code: "EEE 203" },
      { name: "Control Systems", code: "EEE 403" },
    ],
    ratingAvg: 4.8,
    ratingCount: 18,
    sessionsCompleted: 35,
    sessionsCancelled: 3,
    status: "APPROVED",
  },
  {
    key: "rifat-ara",
    name: "Rifat Ara",
    gender: "FEMALE",
    university: RUET,
    department: "CSE",
    year: 3,
    rate: 210,
    courses: [
      { name: "Operating Systems", code: "CSE 305" },
      { name: "Computer Networks", code: "CSE 307" },
      { name: "Algorithms", code: "CSE 301" },
    ],
    ratingAvg: 4.5,
    ratingCount: 6,
    sessionsCompleted: 11,
    sessionsCancelled: 0,
    status: "APPROVED",
  },
  {
    key: "hasan-mahmud",
    name: "Hasan Mahmud",
    gender: "MALE",
    university: KUET,
    department: "Civil Engineering",
    year: 3,
    rate: 160,
    courses: [
      { name: "Strength of Materials", code: "CE 201" },
      { name: "Fluid Mechanics", code: "CE 203" },
      { name: "Engineering Drawing", code: "CE 101" },
    ],
    ratingAvg: 3.9,
    ratingCount: 4,
    sessionsCompleted: 7,
    sessionsCancelled: 2,
    status: "APPROVED",
  },
  {
    key: "ishrat-jahan",
    name: "Ishrat Jahan",
    gender: "FEMALE",
    university: KUET,
    department: "EEE",
    year: 4,
    rate: 240,
    courses: [
      { name: "Power System Analysis", code: "EEE 401" },
      { name: "Electrical Machines", code: "EEE 305" },
      { name: "Electrical Circuits II", code: "EEE 102" },
    ],
    ratingAvg: 4.6,
    ratingCount: 11,
    sessionsCompleted: 19,
    sessionsCancelled: 1,
    status: "APPROVED",
  },
  {
    key: "rahat-hossain",
    name: "Rahat Hossain",
    gender: "MALE",
    university: JU,
    department: "CSE",
    year: 2,
    rate: 160,
    courses: [
      { name: "Programming in C", code: "CSE 101" },
      { name: "Data Structures", code: "CSE 203" },
      { name: "Object Oriented Programming", code: "CSE 201" },
    ],
    ratingAvg: 0,
    ratingCount: 0,
    sessionsCompleted: 2,
    sessionsCancelled: 0,
    status: "APPROVED",
  },
  {
    key: "mala-khatun",
    name: "Mala Khatun",
    gender: "FEMALE",
    university: JU,
    department: "English",
    year: 3,
    rate: 150,
    courses: [
      { name: "English", code: "ENG 101" },
      { name: "Academic Writing", code: "ENG 201" },
      { name: "Communication Skills", code: "ENG 105" },
    ],
    ratingAvg: 4.3,
    ratingCount: 3,
    sessionsCompleted: 5,
    sessionsCancelled: 0,
    status: "APPROVED",
  },
  {
    key: "zayed-rahman",
    name: "Zayed Rahman",
    gender: "MALE",
    university: NSU,
    department: "BBA",
    year: 3,
    rate: 350,
    courses: [
      { name: "Economics", code: "ECO 101" },
      { name: "Accounting", code: "ACC 201" },
      { name: "Statistics and Probability", code: "STA 201" },
    ],
    ratingAvg: 4.9,
    ratingCount: 25,
    sessionsCompleted: 50,
    sessionsCancelled: 2,
    status: "APPROVED",
  },
  {
    key: "samira-haque",
    name: "Samira Haque",
    gender: "FEMALE",
    university: NSU,
    department: "CSE",
    year: 4,
    rate: 320,
    courses: [
      { name: "Computer Networks", code: "CSE 307" },
      { name: "Database Systems", code: "CSE 303" },
      { name: "Software Engineering", code: "CSE 311" },
    ],
    ratingAvg: 4.7,
    ratingCount: 14,
    sessionsCompleted: 30,
    sessionsCancelled: 0,
    status: "APPROVED",
  },
  {
    key: "fahim-ahmed",
    name: "Fahim Ahmed",
    gender: "MALE",
    university: BRACU,
    department: "CSE",
    year: 2,
    rate: 210,
    courses: [
      { name: "Data Structures", code: "CSE 203" },
      { name: "Algorithms", code: "CSE 301" },
      { name: "Programming in C", code: "CSE 101" },
    ],
    ratingAvg: 4.1,
    ratingCount: 4,
    sessionsCompleted: 8,
    sessionsCancelled: 3,
    status: "APPROVED",
  },
  {
    key: "nabila-islam",
    name: "Nabila Islam",
    gender: "FEMALE",
    university: BRACU,
    department: "EEE",
    year: 3,
    rate: 260,
    courses: [
      { name: "Electronic Devices and Circuits", code: "EEE 201" },
      { name: "Digital Logic Design", code: "EEE 205" },
      { name: "Signals and Systems", code: "EEE 203" },
    ],
    ratingAvg: 4.8,
    ratingCount: 10,
    sessionsCompleted: 16,
    sessionsCancelled: 1,
    status: "APPROVED",
  },
  {
    key: "tahmid-alam",
    name: "Tahmid Alam",
    gender: "MALE",
    university: IUT,
    department: "EEE",
    year: 4,
    rate: 290,
    courses: [
      { name: "Microprocessors and Microcontrollers", code: "EEE 309" },
      { name: "Digital Logic Design", code: "EEE 205" },
      { name: "Control Systems", code: "EEE 403" },
    ],
    ratingAvg: 5,
    ratingCount: 8,
    sessionsCompleted: 14,
    sessionsCancelled: 0,
    status: "APPROVED",
  },
  {
    key: "rukaiya-akter",
    name: "Rukaiya Akter",
    gender: "FEMALE",
    university: IUT,
    department: "CSE",
    year: 3,
    rate: 280,
    courses: [
      { name: "Software Engineering", code: "CSE 311" },
      { name: "Database Systems", code: "CSE 303" },
      { name: "Operating Systems", code: "CSE 305" },
    ],
    ratingAvg: 4.6,
    ratingCount: 13,
    sessionsCompleted: 20,
    sessionsCancelled: 2,
    status: "APPROVED",
  },
  {
    key: "shafin-raza",
    name: "Shafin Raza",
    gender: "MALE",
    university: SUST,
    department: "Physics",
    year: 2,
    rate: 150,
    courses: [
      { name: "Physics", code: "PHY 101" },
      { name: "Chemistry", code: "CHM 101" },
      { name: "Engineering Mathematics", code: "MATH 101" },
    ],
    ratingAvg: 0,
    ratingCount: 0,
    sessionsCompleted: 0,
    sessionsCancelled: 0,
    status: "APPROVED",
  },
  {
    key: "jannatul-ferdous",
    name: "Jannatul Ferdous",
    gender: "FEMALE",
    university: SUST,
    department: "CSE",
    year: 4,
    rate: 300,
    courses: [
      { name: "Computer Networks", code: "CSE 307" },
      { name: "Operating Systems", code: "CSE 305" },
      { name: "Algorithms", code: "CSE 301" },
    ],
    ratingAvg: 4.9,
    ratingCount: 17,
    sessionsCompleted: 28,
    sessionsCancelled: 0,
    status: "APPROVED",
  },
  {
    key: "adnan-siddique",
    name: "Adnan Siddique",
    gender: "OTHER",
    university: BUET,
    department: "Mechanical Engineering",
    year: 3,
    rate: 230,
    courses: [
      { name: "Thermodynamics", code: "ME 201" },
      { name: "Engineering Mechanics", code: "ME 101" },
      { name: "Strength of Materials", code: "ME 203" },
    ],
    ratingAvg: 4,
    ratingCount: 2,
    sessionsCompleted: 4,
    sessionsCancelled: 1,
    status: "APPROVED",
  },
  {
    key: "pending-tutor",
    name: "Pending Test Tutor",
    gender: "FEMALE",
    university: SUST,
    department: "EEE",
    year: 2,
    rate: 200,
    courses: [
      { name: "Electrical Circuits I", code: "EEE 101" },
      { name: "Signals and Systems", code: "EEE 203" },
    ],
    ratingAvg: 0,
    ratingCount: 0,
    sessionsCompleted: 0,
    sessionsCancelled: 0,
    status: "PENDING_REVIEW",
  },
  {
    key: "rejected-tutor",
    name: "Rejected Test Tutor",
    gender: "MALE",
    university: DU,
    department: "CSE",
    year: 2,
    rate: 180,
    courses: [
      { name: "Programming in C", code: "CSE 101" },
      { name: "Data Structures", code: "CSE 203" },
    ],
    ratingAvg: 0,
    ratingCount: 0,
    sessionsCompleted: 0,
    sessionsCancelled: 0,
    status: "REJECTED",
    rejectionReason:
      "The demo video is a little too short. Please upload a 30–60 second clip and resubmit.",
  },
];

function crc32(buffer: Buffer): number {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const typeBuffer = Buffer.from(type, "ascii");
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 0);
  return Buffer.concat([length, typeBuffer, data, crc]);
}

/** A real, tiny solid-colour PNG so seeded profile photos render in dev. */
function buildPlaceholderPng(index: number): Buffer {
  const size = 96;
  const palette = [
    [15, 107, 90],
    [201, 106, 61],
    [70, 96, 140],
    [120, 88, 130],
    [176, 120, 40],
  ];
  const [r, g, b] = palette[index % palette.length];

  const raw = Buffer.alloc((size * 3 + 1) * size);
  for (let y = 0; y < size; y += 1) {
    const row = y * (size * 3 + 1);
    raw[row] = 0; // filter: none
    for (let x = 0; x < size; x += 1) {
      const offset = row + 1 + x * 3;
      const shade = y < size / 2 ? 0 : 12;
      raw[offset] = Math.max(0, r - shade);
      raw[offset + 1] = Math.max(0, g - shade);
      raw[offset + 2] = Math.max(0, b - shade);
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", deflateSync(raw)),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

function mp4Box(type: string, payload: Buffer): Buffer {
  const header = Buffer.alloc(8);
  header.writeUInt32BE(8 + payload.length, 0);
  header.write(type, 4, 4, "ascii");
  return Buffer.concat([header, payload]);
}

function u32(value: number): Buffer {
  const buffer = Buffer.alloc(4);
  buffer.writeUInt32BE(value >>> 0, 0);
  return buffer;
}

/**
 * A structurally valid, track-less MP4. It passes the server's ftyp magic-byte
 * check and gives the public page a real <video> source in local development.
 */
function buildPlaceholderMp4(): Buffer {
  const ftyp = mp4Box(
    "ftyp",
    Buffer.concat([
      Buffer.from("isom", "ascii"),
      u32(0x200),
      Buffer.from("isom", "ascii"),
      Buffer.from("mp41", "ascii"),
    ]),
  );

  const mvhd = Buffer.alloc(100);
  mvhd[0] = 0; // version
  mvhd.writeUInt32BE(1000, 12); // timescale
  mvhd.writeUInt32BE(0, 16); // duration
  mvhd.writeUInt32BE(0x00010000, 20); // rate 1.0
  mvhd.writeUInt16BE(0x0100, 24); // volume 1.0
  const matrix = [
    0x00010000, 0, 0,
    0, 0x00010000, 0,
    0, 0, 0x40000000,
  ];
  matrix.forEach((value, index) => {
    mvhd.writeUInt32BE(value, 36 + index * 4);
  });
  mvhd.writeUInt32BE(1, 96); // next track id

  return Buffer.concat([ftyp, mp4Box("moov", mp4Box("mvhd", mvhd))]);
}

function shortUniversity(name: string): string {
  return UNIVERSITIES.find((university) => university.name === name)?.shortName ?? name;
}

function bioFor(tutor: SeedTutor): string {
  const firstCourse = tutor.courses[0]?.name ?? "the course";
  return [
    "Dev seed profile — this is not a real tutor.",
    `I'm a ${tutor.year}th-year ${tutor.department} student at ${shortUniversity(
      tutor.university,
    )}.`,
    `I like breaking ${firstCourse} into small steps, checking what already makes sense, and practising the exam-style questions together.`,
  ].join(" ");
}

async function main() {
  const isProduction =
    process.env.NODE_ENV === "production" ||
    process.env.VERCEL_ENV === "production";

  if (isProduction) {
    throw new Error(
      "seed:dev refuses to run in production. It creates labelled test accounts for local use only.",
    );
  }

  const prisma = new PrismaClient();
  const passwordHash = await bcrypt.hash(DEV_PASSWORD, 10);
  const useLocalMedia =
    (process.env.STORAGE_DRIVER || "local").toLowerCase() === "local";
  const placeholderPhotoCache = new Map<number, Buffer>();
  const placeholderVideo = buildPlaceholderMp4();

  try {
    for (const [index, tutor] of SEED_TUTORS.entries()) {
      const email = `dev-seed-${tutor.key}@example.test`;
      const slug = `dev-seed-${tutor.key}`;
      const displayName = `${tutor.name} (dev seed)`;

      const user = await prisma.user.upsert({
        where: { email },
        create: {
          email,
          passwordHash,
          name: displayName,
          role: "TUTOR",
          gender: tutor.gender,
          university: tutor.university,
          department: tutor.department,
          year: tutor.year,
          emailVerifiedAt: new Date(),
        },
        update: {
          name: displayName,
          role: "TUTOR",
          gender: tutor.gender,
          university: tutor.university,
          department: tutor.department,
          year: tutor.year,
          emailVerifiedAt: new Date(),
          isBanned: false,
          bannedReason: null,
          suspendedUntil: null,
          suspensionReason: null,
          failedLoginCount: 0,
          lockedUntil: null,
        },
      });

      const photoKey = `${MEDIA_ROOT}/${user.id}/photo/dev-seed.png`;
      const videoKey = `${MEDIA_ROOT}/${user.id}/video/dev-seed.mp4`;
      const meetLink = `https://meet.google.com/dev-seed-${tutor.key}`;

      await prisma.user.update({
        where: { id: user.id },
        data: { avatarKey: photoKey },
      });

      const createdAt = new Date(
        Date.UTC(2026, 8, 1) - index * 24 * 60 * 60 * 1000,
      );

      const profile = await prisma.tutorProfile.upsert({
        where: { userId: user.id },
        create: {
          userId: user.id,
          slug,
          bio: bioFor(tutor),
          hourlyRate: tutor.rate,
          demoVideoKey: videoKey,
          meetLink,
          status: tutor.status,
          rejectionReason: tutor.rejectionReason ?? null,
          ratingAvg: tutor.ratingAvg,
          ratingCount: tutor.ratingCount,
          sessionsCompleted: tutor.sessionsCompleted,
          sessionsCancelled: tutor.sessionsCancelled,
          approvedAt: tutor.status === "APPROVED" ? new Date() : null,
          createdAt,
        },
        update: {
          slug,
          bio: bioFor(tutor),
          hourlyRate: tutor.rate,
          demoVideoKey: videoKey,
          meetLink,
          status: tutor.status,
          rejectionReason: tutor.rejectionReason ?? null,
          ratingAvg: tutor.ratingAvg,
          ratingCount: tutor.ratingCount,
          sessionsCompleted: tutor.sessionsCompleted,
          sessionsCancelled: tutor.sessionsCancelled,
          approvedAt: tutor.status === "APPROVED" ? new Date() : null,
          createdAt,
        },
      });

      const courseNames = tutor.courses.map((course) => course.name);
      for (const course of tutor.courses) {
        await prisma.tutorCourse.upsert({
          where: {
            tutorId_courseName: {
              tutorId: profile.id,
              courseName: course.name,
            },
          },
          create: {
            tutorId: profile.id,
            courseName: course.name,
            universityCode: course.code ?? null,
          },
          update: { universityCode: course.code ?? null },
        });
      }

      // Keep the seeded course list exact without touching a course that any
      // historical booking refers to.
      await prisma.tutorCourse.deleteMany({
        where: {
          tutorId: profile.id,
          courseName: { notIn: courseNames },
          bookings: { none: {} },
        },
      });

      if (useLocalMedia) {
        let photo = placeholderPhotoCache.get(index % 5);
        if (!photo) {
          photo = buildPlaceholderPng(index);
          placeholderPhotoCache.set(index % 5, photo);
        }
        await writeLocalObject(photoKey, photo);
        await writeLocalObject(videoKey, placeholderVideo);
      }
    }

    const approved = SEED_TUTORS.filter(
      (tutor) => tutor.status === "APPROVED",
    ).length;
    const pending = SEED_TUTORS.filter(
      (tutor) => tutor.status === "PENDING_REVIEW",
    ).length;
    const rejected = SEED_TUTORS.filter(
      (tutor) => tutor.status === "REJECTED",
    ).length;

    console.log(
      `Dev seed complete: ${approved} approved tutors, ${pending} pending, ${rejected} rejected.`,
    );
    console.log(
      "Every seeded account uses @example.test and is labelled “(dev seed)”. Their login password is:",
    );
    console.log(`  ${DEV_PASSWORD}`);
    if (useLocalMedia) {
      console.log("Placeholder photos and demo videos were written to .uploads.");
    } else {
      console.log(
        "STORAGE_DRIVER is not local, so no media files were written. The seeded media keys will not resolve.",
      );
    }
    console.log(
      "Search is at /search. Run this script against a development database only.",
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
