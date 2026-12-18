import { AUTO_RELEASE_HOURS } from "@/config/completion";
import {
  DEFAULT_COMMISSION_RATES,
  TUTOR_NO_SHOW_GOODWILL_BDT,
  type CommissionRates,
} from "@/config/payments";
import { MAX_HOURLY_RATE, MIN_HOURLY_RATE } from "@/lib/validation/tutor";

export type Faq = { question: string; answer: string };

/**
 * Shown on the home page and on /faq. Keep answers in line with the policies.
 * Pass the live commission rates from the settings centre (D059).
 */
export function studentFaqs(rates: CommissionRates = DEFAULT_COMMISSION_RATES): Faq[] {
  return [
    {
      question: "Is this academic cheating?",
      answer:
        "No. Tutors explain concepts, work through practice questions and review your own attempts. They never sit exams or write work you submit. Our Academic Integrity Policy sets out the rules, and every chat has a Report button if anyone crosses the line.",
    },
    {
      question: "How do I pay?",
      answer:
        "Through bKash Send Money. Send the exact amount, then submit the transaction ID on the booking page. Your slot is held for 15 minutes while you pay and stays reserved for up to 12 hours while we verify it. Most payments are confirmed within a few hours.",
    },
    {
      question: "What if I need to cancel?",
      answer:
        "Your refund depends on how much notice you give: 100% with 24 hours or more, 90% with 4 to 24 hours, 70% with 1 to 4 hours, and 50% with less than an hour. The booking page shows the exact amount before you confirm.",
    },
    {
      question: "What if my tutor doesn't attend?",
      answer: `You can choose a full refund plus ৳${TUTOR_NO_SHOW_GOODWILL_BDT} from itakitaa, or a new time that suits you both. The tutor is not paid for the missed session, and the no-show is recorded. Report it from the booking page and our team will follow up.`,
    },
    {
      question: "Can I choose a female tutor?",
      answer:
        "Yes. Choose \"Female tutor\" under Tutor in the search filters. Gender is never shown on public profiles and never affects search ranking.",
    },
    {
      question: "How much does itakitaa charge?",
      answer: `The price shown is the price you pay. itakitaa keeps ${rates.oneOnOnePercent}% of each one-on-one session and ${rates.cohortPercent}% of each group class seat. The tutor receives the rest once the session is complete.`,
    },
    {
      question: "How do I report a concern?",
      answer:
        "Open the booking chat and tap Report. Choose a category and add details if you wish. Our team reviews the conversation, the other person is not told who reported it, and we can hold the tutor's payout while we investigate.",
    },
    {
      question: "Where can I read the full policies?",
      answer:
        "The Terms, Refund, Academic Integrity and Privacy policies are linked at the bottom of every page. Each one is short and written in plain language.",
    },
  ];
}

export const CLASS_FAQS: Faq[] = [
  {
    question: "How do group classes work?",
    answer:
      "A verified tutor leads a focused session on Google Meet for a small group. You reserve one seat and pay for it by bKash. Early seats cost less than later ones.",
  },
  {
    question: "What if a class doesn't fill up?",
    answer:
      "Each class needs a minimum number of seats to run. If it doesn't reach that number in time, the class is cancelled and everyone receives a full refund.",
  },
];

export function tutorFaqs(rates: CommissionRates = DEFAULT_COMMISSION_RATES): Faq[] {
  return [
    {
      question: "Who can become a tutor?",
      answer:
        "Students at a Bangladeshi university who have completed the courses they want to teach. You apply with your university email, and our team reviews your photo, bio and demo video before your profile goes live.",
    },
    {
      question: "How much do tutors earn?",
      answer: `You set your own hourly rate between ৳${MIN_HOURLY_RATE} and ৳${MAX_HOURLY_RATE}. You keep ${100 - rates.oneOnOnePercent}% of each one-on-one session and ${100 - rates.cohortPercent}% of each group class seat.`,
    },
    {
      question: "When are tutors paid?",
      answer: `After a session, both sides confirm it. If no concern is raised, it completes automatically ${AUTO_RELEASE_HOURS} hours after it ends, and your payout is sent to your bKash account.`,
    },
  ];
}
