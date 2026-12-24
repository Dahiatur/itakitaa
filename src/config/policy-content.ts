import {
  PAYMENT_REVIEW_HOURS,
  STUDENT_CANCELLATION_LADDER,
  TUTOR_NO_SHOW_GOODWILL_BDT,
} from "@/config/payments";
import { COHORT_RULES } from "@/config/cohorts";
import type { PolicySlug } from "@/config/policies";

/**
 * Plain-language policy copy. Numbers that also drive the product (the
 * cancellation ladder and goodwill amount) are read from `config/payments.ts`
 * so a policy page cannot quote a rule the money engine no longer applies.
 */

export type PolicyBlock =
  | { kind: "paragraph"; text: string }
  | { kind: "list"; items: string[] }
  | { kind: "steps"; items: string[] }
  | { kind: "callout"; text: string }
  | { kind: "table"; headers: string[]; rows: string[][] };

export type PolicySection = {
  heading: string;
  blocks: PolicyBlock[];
};

const tierWindowLabel: Record<string, string> = {
  STUDENT_EARLY: "24 hours or more before the session",
  STUDENT_4_24H: "Between 4 and 24 hours before",
  STUDENT_1_4H: "Between 1 and 4 hours before",
  STUDENT_LATE: "Less than 1 hour before",
};

const cancellationRows: string[][] = STUDENT_CANCELLATION_LADDER.map(
  (terms) => [
    tierWindowLabel[terms.key] ?? "Before the session",
    `${terms.refundPercent}% of what you paid`,
    terms.tutorCompPercent > 0
      ? `${terms.tutorCompPercent}% of the session fee`
      : "Nothing",
  ],
);

const academicIntegrity: PolicySection[] = [
  {
    heading: "What we are here for",
    blocks: [
      {
        kind: "paragraph",
        text: "itakitaa exists so a student can understand a course they are struggling with. A session should leave you able to explain the idea yourself, not holding work someone else did.",
      },
      {
        kind: "paragraph",
        text: "A tutor may explain concepts, work through past-paper questions, review an attempt you made, correct mistakes, build a study plan, and show you how to approach a problem. That is teaching.",
      },
    ],
  },
  {
    heading: "What a tutor may not do",
    blocks: [
      {
        kind: "list",
        items: [
          "Take an exam, quiz, viva, or lab assessment for you, or join one pretending to be you.",
          "Write an assignment, report, lab sheet, thesis section, or any work you submit as your own.",
          "Do your submitted work line by line while you copy it, including through screen sharing.",
          "Share restricted exam papers, answer keys, or confidential departmental material.",
          "Impersonate you in a class, group, or online submission system.",
          "Record a session without the other person's agreement.",
        ],
      },
      {
        kind: "callout",
        text: "A tutor who is asked to do any of these things should say no and may end the session. You will not be penalised for refusing a dishonest request.",
      },
    ],
  },
  {
    heading: "During exams and deadlines",
    blocks: [
      {
        kind: "paragraph",
        text: "Do not book a session to get live help during an exam, a timed test, or an assessment that is meant to be your own work. If a session overlaps an exam period, use it to prepare, not to receive answers.",
      },
      {
        kind: "paragraph",
        text: "If you are unsure whether something is allowed by your university, ask your course teacher. Their rule is the one that applies.",
      },
    ],
  },
  {
    heading: "Tutors must protect their own standing",
    blocks: [
      {
        kind: "paragraph",
        text: "Tutors are university students too. Sharing restricted material or doing someone's submitted work can put a tutor's own degree at risk. Tutors must follow their university's rules as well as this policy.",
      },
    ],
  },
  {
    heading: "Reporting a concern",
    blocks: [
      {
        kind: "paragraph",
        text: "Every booking has a Report button in the chat. Choose Academic dishonesty, add a sentence about what happened, and send it. Reports reach our team, and the other person is not told who reported.",
      },
      {
        kind: "paragraph",
        text: "We read the chat, the booking details, and any payment information before deciding. We may speak to both people, ask for more context, or pause a payout while we look.",
      },
    ],
  },
  {
    heading: "What can happen after a report",
    blocks: [
      {
        kind: "list",
        items: [
          "No action, if the concern does not hold up or was a misunderstanding.",
          "A warning and a note on the account.",
          "A recorded strike, which stays on the account history.",
          "Removal of a tutor profile from public search.",
          "Suspension for a set number of days, or a permanent ban.",
          "A refund, partial refund, or release of payment under the Refund Policy.",
        ],
      },
      {
        kind: "paragraph",
        text: "Every decision is written into our internal audit log so it can be reviewed later. We aim to be fair to both people, and we will tell you the outcome that affects you.",
      },
    ],
  },
  {
    heading: "If you are not sure",
    blocks: [
      {
        kind: "paragraph",
        text: "Ask before you book. Message support through the contact details in the footer. A short question now is much better than a problem during an exam week.",
      },
    ],
  },
];

const terms: PolicySection[] = [
  {
    heading: "Agreeing to these terms",
    blocks: [
      {
        kind: "paragraph",
        text: "By creating an account, booking a session, or tutoring on itakitaa, you agree to these Terms of Service, the Academic Integrity Policy, the Refund and Cancellation Policy, and the Privacy Policy.",
      },
      {
        kind: "paragraph",
        text: "If you do not agree, please do not use the service. You must be able to enter a binding agreement under the laws of Bangladesh to create an account.",
      },
    ],
  },
  {
    heading: "Your account",
    blocks: [
      {
        kind: "list",
        items: [
          "Give accurate information and keep it current.",
          "One role per account: student, tutor, or admin. A tutor who also wants tutoring needs a separate student account with a different email.",
          "Keep your password private. You are responsible for activity on your account.",
          "Verify your email address. Tutors must use an allowlisted university email domain.",
          "Do not create accounts to evade a suspension or ban.",
        ],
      },
      {
        kind: "paragraph",
        text: "We may ask you to reset your password, verify your email, or confirm account details before you can book or tutor.",
      },
    ],
  },
  {
    heading: "Tutors",
    blocks: [
      {
        kind: "paragraph",
        text: "Every tutor profile is reviewed by our team before it appears in search. A tutor must provide a real photo, a short bio, at least one course, a demo video, a Google Meet link, and an hourly rate within the range itakitaa allows.",
      },
      {
        kind: "list",
        items: [
          "Keep your availability realistic and join sessions on time.",
          "Use the Google Meet link saved on your profile for the session.",
          "Never ask a student to pay you outside the platform.",
          "Do not move a confirmed session off itakitaa or arrange a private paid session to avoid the platform fee.",
          "Keep the student's information private. Do not share their name, chat, or work.",
        ],
      },
      {
        kind: "paragraph",
        text: "itakitaa keeps a platform fee from each session fee or group-class seat. The rest is the tutor's payout. A payout is created only after a session is completed, cancelled under the Refund Policy, or resolved through a dispute, and it is sent by bKash to the tutor.",
      },
    ],
  },
  {
    heading: "Fees",
    blocks: [
      {
        kind: "paragraph",
        text: "itakitaa sets the platform fee, the allowed range of tutor rates, and any other fees. These may change at itakitaa's discretion, and more detailed rules may be published later.",
      },
      {
        kind: "paragraph",
        text: "A change never alters the price of a booking that has already been made. The price you see when you book is the price you pay, and a tutor's payout for that booking follows the terms in place when it was made.",
      },
    ],
  },
  {
    heading: "Students",
    blocks: [
      {
        kind: "list",
        items: [
          "Book only sessions you intend to attend.",
          "Pay the exact amount shown for the booking through the platform's bKash instructions.",
          "Do not ask a tutor to do your submitted work or sit an assessment for you.",
          "Treat the tutor with respect. Harassment, threats, discrimination, and spam are not allowed.",
          "Do not ask a tutor to continue privately to avoid the platform fee.",
        ],
      },
    ],
  },
  {
    heading: "Bookings and payment",
    blocks: [
      {
        kind: "steps",
        items: [
          "You choose a real open slot and the price is fixed at that moment.",
          "The slot is held for 15 minutes while you send the bKash payment and submit the transaction details.",
          `Our team reviews the payment for up to ${PAYMENT_REVIEW_HOURS} hours. The slot stays reserved during that review.`,
          "Once the payment is confirmed, the booking is confirmed and the Google Meet link becomes visible to both people.",
          "The money is held by itakitaa until the session is completed, cancelled, or resolved.",
        ],
      },
      {
        kind: "paragraph",
        text: "Payment is manual: you send money by bKash and submit the transaction ID. itakitaa does not store card details and does not move money automatically.",
      },
    ],
  },
  {
    heading: "Cancellations, no-shows, and refunds",
    blocks: [
      {
        kind: "paragraph",
        text: "The Refund and Cancellation Policy is part of these terms. It sets out the exact percentage you get back depending on when you cancel, what happens if a tutor cancels or does not join, and how refunds are sent.",
      },
      {
        kind: "callout",
        text: "Read the Refund Policy before you pay. The split shown on your booking page before you cancel is the split we apply.",
      },
    ],
  },
  {
    heading: "Reviews",
    blocks: [
      {
        kind: "paragraph",
        text: "Only a student can review a session, only after it is completed, and only once. Reviews must describe your own experience. We may hide a review that contains personal information, abuse, or content unrelated to the session, and we will record why.",
      },
    ],
  },
  {
    heading: "Behaviour and safety",
    blocks: [
      {
        kind: "list",
        items: [
          "Do not harass, threaten, or discriminate against anyone.",
          "Do not send sexual content, spam, or unsolicited contact requests.",
          "Keep chat and payments on itakitaa. Phone numbers, emails and outside links are hidden in chat automatically, and repeated attempts to move a session or payment elsewhere can lead to an account being paused.",
          "Do not ask for or share passwords, one-time codes, or bank details.",
          "Do not attempt to access another person's account or our admin tools.",
          "Do not use the platform to break your university's academic rules.",
        ],
      },
      {
        kind: "paragraph",
        text: "Keyword flags in chat are advisory: our team reads the context before acting. A safety report can lead to a warning, strike, suspension, or ban, and every decision is logged.",
      },
    ],
  },
  {
    heading: "Suspension and ending an account",
    blocks: [
      {
        kind: "paragraph",
        text: "We may suspend or ban an account for breaking these terms, for academic dishonesty, for unsafe behaviour, or where we must protect another person. Where it is safe and fair to do so, we tell you why and how to ask for a review.",
      },
      {
        kind: "paragraph",
        text: "You can stop using itakitaa at any time. Financial and safety records are kept as described in the Privacy Policy, even after an account is closed.",
      },
    ],
  },
  {
    heading: "Our role and limits",
    blocks: [
      {
        kind: "paragraph",
        text: "itakitaa connects students with verified university tutors and holds payment until a session is settled. Tutors are independent people, not employees of itakitaa. We do not guarantee a particular grade, admission, or result.",
      },
      {
        kind: "paragraph",
        text: "We work to keep the service available and correct, but it may occasionally be interrupted or contain mistakes. To the extent the law allows, our responsibility for a booking is limited to the amount you paid for that booking. Nothing here removes rights you have under Bangladeshi law.",
      },
    ],
  },
  {
    heading: "Changes and contact",
    blocks: [
      {
        kind: "paragraph",
        text: "We may update these terms as the service changes. The date at the top of this page shows the current version. If a change materially affects money or safety, we will tell account holders by email before it applies.",
      },
      {
        kind: "paragraph",
        text: "Questions about these terms can go to the support contact in the footer.",
      },
    ],
  },
];

const refund: PolicySection[] = [
  {
    heading: "The short version",
    blocks: [
      {
        kind: "table",
        headers: ["When you cancel", "You get back", "Tutor receives"],
        rows: cancellationRows,
      },
      {
        kind: "paragraph",
        text: "Percentages apply to the amount you actually paid. Refunds are whole taka and are rounded down, so we never refund more than we received.",
      },
      {
        kind: "callout",
        text: `If a tutor does not join a confirmed session, you get 100% back plus ৳${TUTOR_NO_SHOW_GOODWILL_BDT} goodwill from itakitaa.`,
      },
    ],
  },
  {
    heading: "Before the session is confirmed",
    blocks: [
      {
        kind: "list",
        items: [
          "If the 15-minute hold ends before you submit payment details, the slot is released and nothing is charged.",
          `If we cannot verify a payment within the ${PAYMENT_REVIEW_HOURS}-hour review window, the booking expires and a full refund is arranged automatically.`,
          "If a payment is rejected, we check whether money actually arrived. If it did, a full refund is arranged. If it did not, the booking expires and nothing is charged.",
        ],
      },
    ],
  },
  {
    heading: "Student cancellations",
    blocks: [
      {
        kind: "paragraph",
        text: "Once a booking is confirmed, the refund depends on how much notice you give. The booking page shows the exact split before you confirm a cancellation.",
      },
      {
        kind: "paragraph",
        text: "Tutor compensation is a percentage of the session fee. It exists because the tutor kept the time free and may have turned down another student.",
      },
      {
        kind: "paragraph",
        text: "You can't reschedule in the app yet. If you need a different time, cancel under this policy and book again, or contact support if something exceptional happened.",
      },
    ],
  },
  {
    heading: "Tutor cancellations and no-shows",
    blocks: [
      {
        kind: "list",
        items: [
          "If a tutor cancels a confirmed session, you get 100% back and the tutor is not paid. The tutor may also be reviewed for a strike.",
          "If a tutor does not join, you choose: 100% back plus the goodwill amount above, or a new time that suits you both. Either way the tutor gets a no-show strike.",
          "A tutor who is more than 15 minutes late counts as not joining, unless you choose to go ahead with the session.",
          "If you do not join a confirmed session and the tutor does, no refund is due. The tutor is paid as if the session happened, because they kept the time for you. Joining late doesn't extend the session.",
        ],
      },
      {
        kind: "paragraph",
        text: "A no-show is decided by our team using the booking, chat, and join evidence. Opening the Meet link is evidence, not proof of attendance.",
      },
    ],
  },
  {
    heading: "Group classes",
    blocks: [
      {
        kind: "list",
        items: [
          "A group-class seat is a booking of its own, so everything above applies to your seat: the cancellation table, no-shows, disputes, and reviews. Nothing that happens to another student's seat changes yours.",
          `The first ${COHORT_RULES.baseSeats} seats cost the tutor's base price, and each seat after that costs a little more. Your price is fixed when you take the seat.`,
          `A class runs only if at least ${COHORT_RULES.baseSeats} students have paid ${COHORT_RULES.fillDeadlineHours} hours before it starts. If it falls short, we cancel it and every paid seat gets 100% back.`,
          "If the tutor doesn't join, we either move the class to a new time or refund everyone. If you can't make the new time, you get 100% back.",
          "If you don't join a class that runs, no refund is due.",
          "If the tutor cancels a group class, every paid seat gets 100% back.",
          "If a class is cut short, for example the tutor drops out partway, report it from your booking within the completion window and our team reviews it, which can mean a partial refund.",
        ],
      },
    ],
  },
  {
    heading: "Disputes",
    blocks: [
      {
        kind: "paragraph",
        text: "Either participant can raise a concern from a finished booking instead of accepting the default outcome. The booking moves into a paused state: auto-release and payout stop until our team reviews the chat, payment, and join evidence.",
      },
      {
        kind: "paragraph",
        text: "A resolved dispute ends in one of four ways: full payment to the tutor, partial payment with a partial refund, a full refund, or a partial refund. Refunds and payouts created by a decision still go through the normal money queues and are recorded with a bKash transaction ID.",
      },
    ],
  },
  {
    heading: "How refunds are sent",
    blocks: [
      {
        kind: "list",
        items: [
          "Refunds are sent by bKash to the number you gave us. Keep your account phone number current.",
          "Our team sends the money and records the real bKash transaction ID. The refund appears on your booking page with its status.",
          "We send refunds as soon as we can, usually within a few business days. A large refund or a public holiday can take longer.",
          "The ৳20 goodwill is paid as a separate cash refund. It is not stored credit and does not reduce what the tutor is owed.",
          "If a refund is due after a dispute or a cancellation, it is never marked paid until a real transfer has happened.",
        ],
      },
    ],
  },
  {
    heading: "What is not refunded",
    blocks: [
      {
        kind: "list",
        items: [
          "A session you attended and completed. Use the review or a dispute if something was wrong.",
          "A student no-show, as described above.",
          "Amounts already correctly paid to a tutor after a completed session, except where a dispute decision changes the outcome.",
        ],
      },
      {
        kind: "paragraph",
        text: "If you believe a charge or refund is wrong, contact support with your booking code before opening a dispute. We would rather fix it directly.",
      },
    ],
  },
  {
    heading: "Questions",
    blocks: [
      {
        kind: "paragraph",
        text: "Use the support contact in the footer with your booking code. Do not send money to anyone who contacts you privately claiming to be from itakitaa.",
      },
    ],
  },
];

const privacy: PolicySection[] = [
  {
    heading: "What we collect",
    blocks: [
      {
        kind: "list",
        items: [
          "Account: name, email address, mobile number, role, password hash, and email verification state.",
          "Tutor details: university, department, year, gender (used only for the male or female tutor filter), bio, photo, demo video, courses, hourly rate, and Google Meet link.",
          "Bookings: course, start and end time, fee, status, booking code, and the Meet link saved for that session.",
          "Payment evidence: the bKash number you sent from, the transaction ID, the amount you claimed, and any note you add. We never collect your bKash PIN or card details.",
          "Chat: messages you send in a booking, plus safety reports you submit.",
          "Sessions: notes your tutor writes and files shared for a class.",
          "Parents: a parent's name and email, if a student adds one.",
          "Tutor payouts: the bKash number and account name we pay.",
          "Safety and operations: keyword flags, reports, strikes, account actions, disputes, Meet-link open times, and an internal audit log of admin actions.",
          "Technical data needed to run the service, such as request logs and error information. We do not run advertising trackers.",
        ],
      },
    ],
  },
  {
    heading: "What is public",
    blocks: [
      {
        kind: "paragraph",
        text: "An approved tutor profile is public: name, photo, university, department, year, bio, courses, hourly rate, demo video, rating, review count, and completed-session count. Reviews show the student's first name and last initial only.",
      },
      {
        kind: "callout",
        text: "A tutor's email address and Google Meet link are never shown on a public profile. The Meet link becomes visible to the student only after payment is confirmed.",
      },
    ],
  },
  {
    heading: "Why we use it",
    blocks: [
      {
        kind: "list",
        items: [
          "Create and secure your account, verify your email, and reset your password.",
          "Show honest tutor profiles and let students search by course, university, price, or a male or female tutor.",
          "Hold a slot, review payment evidence, confirm a booking, and release the Meet link at the right time.",
          "Run chat, safety reports, disputes, refunds, and payouts.",
          "Send transactional email such as verification, reminders, receipts, and safety updates.",
          "Prevent fraud, double-booking, and abuse, and meet our legal obligations.",
        ],
      },
      {
        kind: "paragraph",
        text: "We do not sell personal data. We do not use your chat to train advertising models.",
      },
    ],
  },
  {
    heading: "Who processes data for us",
    blocks: [
      {
        kind: "list",
        items: [
          "Supabase — managed Postgres database.",
          "Vercel — application hosting and scheduled jobs.",
          "Cloudflare R2 — storage for tutor photos, demo videos and class files.",
          "Gmail (Google) — sends our email.",
          "Google — sign-in, if you choose “Continue with Google”.",
          "Sentry — error reports, so we can fix problems.",
          "Pusher — realtime delivery for booking chat. Messages are stored in our database first, so chat still works if realtime is unavailable.",
          "Our own admin team — limited access for payment review, safety, disputes, and support.",
        ],
      },
      {
        kind: "paragraph",
        text: "These providers process data on our instructions. Some may store data outside Bangladesh; we choose reputable providers with standard security practices. We may also disclose information if the law requires it or to protect someone from serious harm.",
      },
    ],
  },
  {
    heading: "Cookies and sessions",
    blocks: [
      {
        kind: "paragraph",
        text: "We use a session cookie to keep you signed in and a security token to protect forms. These are needed for the service to work. We do not use advertising or cross-site tracking cookies.",
      },
    ],
  },
  {
    heading: "How long we keep data",
    blocks: [
      {
        kind: "list",
        items: [
          "Account and profile data is kept while your account exists.",
          "Bookings, payments, refunds, payouts, reviews, and audit records are kept as financial and safety records. They are not deleted; status fields show what happened.",
          "Chat is readable by participants until seven days after a booking ends, then closes. Admins keep transcript access for safety and disputes.",
          "Verification and password-reset tokens are stored hashed and expire quickly: 24 hours for verification and 1 hour for a reset link.",
          "Server logs are kept only as long as needed to operate and secure the service.",
        ],
      },
    ],
  },
  {
    heading: "Your choices",
    blocks: [
      {
        kind: "list",
        items: [
          "Update your profile and phone number from your account pages.",
          "Ask support to correct inaccurate account information.",
          "Ask support about access to your data or closing your account. We will explain what we must keep for financial, fraud, or safety reasons.",
          "Report a privacy concern using the support contact in the footer.",
        ],
      },
    ],
  },
  {
    heading: "Security",
    blocks: [
      {
        kind: "paragraph",
        text: "Passwords are hashed, not stored in plain text. Verification and reset tokens are stored hashed. Traffic is encrypted in transit. Admin tools are limited to admin accounts, every admin change is written to an audit log, and money actions are reviewed by a person.",
      },
      {
        kind: "paragraph",
        text: "No service can promise perfect security. If we become aware of a breach that affects your data, we will tell affected people and take steps to limit harm.",
      },
    ],
  },
  {
    heading: "Younger students",
    blocks: [
      {
        kind: "paragraph",
        text: "itakitaa is built for university students and adults. If you are under 18, use it only with a parent or guardian's permission and with their involvement in payment.",
      },
    ],
  },
  {
    heading: "Changes and contact",
    blocks: [
      {
        kind: "paragraph",
        text: "If this policy changes in a way that matters, we will update the date on this page and tell account holders by email where appropriate. Questions can go to the support contact in the footer.",
      },
    ],
  },
];

/** Published policy text. It never quotes the commission percentage (D077). */
export const POLICY_CONTENT: Record<PolicySlug, PolicySection[]> = {
  "academic-integrity": academicIntegrity,
  terms,
  refund,
  privacy,
};

/** Used by the refund page and the landing callout so the table cannot drift. */
export function cancellationSummaryRows(): string[][] {
  return cancellationRows;
}
