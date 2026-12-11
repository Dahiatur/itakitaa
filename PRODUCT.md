# Product

<!-- impeccable:product-schema 1 -->

> Written for the demo redesign (2026-12-11) from the repo's own docs (`docs/PROJECT_BRIEF.md`, `docs/DECISIONS.md`, `DESIGN.md`) and Farhan's recorded decisions. Facts marked *(inferred)* were not confirmed in an interview.

## Platform

web

## Users

- **Students** at Bangladeshi universities (primary). Mostly on Android phones in a browser, often on mobile data, usually close to an exam. Job: find someone who passed the exact course they are stuck on, book an hour, pay safely, and get through the exam.
- **Tutors**: seniors at the same universities who passed those courses with good grades. Job: earn on their own hours with a predictable payout.
- **Parents** *(secondary)*: pay for or approve sessions and want proof the tutor is real and the money is safe.
- **Admin** (the founding team): verifies tutors, confirms bKash payments, handles refunds, payouts, disputes.

## Product Purpose

A peer-tutoring marketplace: verified seniors teach 1-on-1 Google Meet sessions and small group classes (cohorts of 3 to 10 seats) on the exact university course a student is taking. The platform holds the money until the session happens. Success is a student who books, gets the session, and comes back before the next exam.

## Positioning

Course-level matching with seniors from the same syllabus (search by course code like "EEE 101"), not generic subject tutors. Money is held by itakitaa and only released after the session; a tutor who doesn't show means a full refund plus ৳20. Group-class seats get cheaper the earlier you join.

## Operating Context

- Payment is manual at launch: bKash Send Money plus a transaction ID, confirmed by an admin within 12 hours.
- Sessions run on the tutor's own Google Meet link, released only after payment is confirmed.
- Times are Bangladesh time; prices are integer taka (৳150–৳350 per hour for 1-on-1).

## Capabilities and Constraints

- Search by course, university, price, female tutors only; ranking is by quality, not price.
- Tutor profile: photo, bio, courses, rate, demo video, reviews (rating shown only from 3 reviews).
- Weekly availability, 15-minute payment hold, chat with keyword flags, reports, disputes, reviews.
- Group classes: base price for the first 3 seats, +3% per later seat, runs if 3 seats are paid 24h before.
- Commission 15% 1-on-1, 25% group (internal; not shown to students).
- English by default, Bangla later via a setting.

## Brand Commitments

- Name **itakitaa** with Farhan's hand-drawn wordmark (`public/brand`), and his hand-drawn illustrations (D054, D055).
- Copy: professional, clear and warm. Full sentences, no slang, no jokes, no emoji (D052).
- Farhan dislikes "AI slop": gradients, glow orbs, flashy dashboards. He likes subtle shimmer, a real navbar, motion and carousels.

## Evidence on Hand

- No real tutors, reviews or counts yet. Labelled sample tutors, classes and reviews exist in code (`src/server/demo/sample-content.ts`). Never invent counts, ratings or testimonials as real.

## Product Principles

1. Proof before promise: show what was checked (university email, demo reviewed) and what happens to the money.
2. Phone first, cheap Android first.
3. One clear next step per screen.
4. Honest numbers or none.

## Accessibility & Inclusion

WCAG AA contrast, 44px touch targets, 16px inputs, reduced-motion respected, Bangla script support.
