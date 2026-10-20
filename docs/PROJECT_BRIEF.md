# itakitaa — Project Brief

Condensed from `itakitaa_blueprint_v2.0` + locked decisions. This file is the short source of truth.

## Product

A 1-on-1 peer-tutoring marketplace for Bangladeshi university students. A student finds a verified senior who passed the same course, books a 1-hour Google Meet session, pays through the platform, and reviews the tutor afterwards. Warm, human, "bhaiya/apu" voice. Mobile-first; Android browser is the primary client.

## Core loop

1. Student searches by course/university, optionally filters to female tutors.
2. Opens a tutor profile: photo, bio, courses, rate, demo video, rating.
3. Picks a slot from the tutor's weekly availability.
4. Booking is created with a 15-minute payment hold.
5. Student pays the platform bKash number manually and submits the transaction ID.
6. Admin confirms; booking becomes confirmed, payment becomes held, both parties get the Meet link.
7. Both join through `/api/bookings/[id]/join`, which logs the click and redirects to the tutor's personal Meet link.
8. Both confirm completion, or payment auto-releases 12 hours after session end if no dispute.
9. Admin marks the tutor payout paid (session fee minus 15% commission); student reviews.

## P0 scope

- Email/password auth, email verification for everyone, university email for tutors.
- Tutor onboarding: photo, bio, courses, rate 150–350 BDT/hr, demo video, one personal Google Meet link, admin approval.
- Search and filters (course, university, gender, price), ranked by quality score.
- Weekly availability, on-the-fly slots, booking with hold expiry.
- Manual bKash payment, escrow states, admin confirm, refunds, tutor payouts.
- Pusher chat + keyword flags + one-tap harassment report + chat logs.
- Cron: T-24h and T-2h reminders, completion prompts, auto-release, hold expiry.
- Reviews, ratings, strikes.
- Admin queues: verification, payments, payouts, refunds, disputes, flagged chats, reports, users.
- Landing page, Academic Integrity Policy, Terms, Refund Policy, Privacy, mobile polish.
- `PaymentProvider` interface; bKash merchant integration is the last optional milestone.

## Locked decisions

- Single Next.js 14 App Router app, TypeScript, Tailwind, Prisma, Supabase Postgres, NextAuth, Pusher, Cloudflare R2, Brevo or Resend, Vercel.
- No Express server. No Redis.
- Double-booking prevented by Postgres transaction + unique constraint on tutor + start time; 15-minute payment hold.
- Phone collected, not OTP-verified. Tutor university email required.
- No Calendar API. Tutor stores one Meet link. Join is a logged redirect.
- Completion: both confirm or auto-release 12h after session end if no dispute.
- Vercel Cron every 5 minutes calls idempotent, secret-protected routes.
- Manual payments first. bKash merchant API behind `PaymentProvider`, last milestone.
- Commission is one config value, default 15%. No tiers.
- Money is integer taka. Cancellation/refund table lives in one config file.
- Timezone Asia/Dhaka. Bookable slots computed on the fly.
- Fraud: chat keyword flags only (phone numbers, "bKash", "WhatsApp").
- Safety P0: gender filter, tutor availability hours, one-tap report, chat logging, strikes, policies.
- Out of scope: Nagad, tiers, referrals, SMS, phone OTP, Calendar API, mobile app, AI recommendations, forums, in-app video, subscriptions, extra languages.

## Product rules

- Search ranks by quality (rating, session count, completion, demo video), not price.
- Minimum price 150 BDT/hr, maximum 350 BDT/hr.
- No fake reviews, testimonials, tutor data, or trust-bar numbers in user-visible UI. Dev seed data is marked and never runs in production.
- Error messages are human and specific.
- No secrets in code. `.env.example` documents every variable.

## Main risks

1. Manual payment confirmation becomes an ops bottleneck and collides with slot holds.
2. No-shows/disputes without duration tracking; admin must judge from join logs and chat.
3. Cold-start supply; empty search results kill trust.
4. Off-platform leakage via chat/Meet.
5. A safety incident going viral.
6. Scope creep into reschedule, tiers, referrals, or bKash before launch.
7. Vercel Hobby cron frequency limits (5-minute cron needs Pro or an external scheduler).
