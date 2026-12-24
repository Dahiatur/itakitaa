import { AUTO_RELEASE_HOURS } from "@/config/completion";
import { TUTOR_NO_SHOW_GOODWILL_BDT } from "@/config/payments";

export type Faq = { question: string; answer: string };

/**
 * Shown on the home page and on /faq. Keep answers in line with the policies.
 * Public copy never quotes rate limits or the commission percentage (D077).
 */
export function studentFaqs(): Faq[] {
  return [
    {
      question: "Is this cheating?",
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
      answer:
        "You pay the price shown, with nothing added. Our platform fee comes out of it, and the rest goes to your tutor.",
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

export function tutorFaqs(): Faq[] {
  return [
    {
      question: "Who can become a tutor?",
      answer:
        "Students at a Bangladeshi university who have completed the courses they want to teach. You apply with your university email, and our team reviews your photo, bio and demo video before your profile goes live.",
    },
    {
      question: "How much do tutors earn?",
      answer:
        "You set your own hourly rate, and you receive each session fee minus itakitaa's platform fee. The details are shared with you during onboarding and may change, as set out in the Terms of Service.",
    },
    {
      question: "When are tutors paid?",
      answer: `A session completes as soon as you and the student both confirm it. It also completes ${AUTO_RELEASE_HOURS} hours after it ends if the student confirmed it, or if you joined from the booking page and nobody reports a problem. Otherwise our team checks first. We pay completed sessions on Sundays to your confirmed bKash number.`,
    },
  ];
}
