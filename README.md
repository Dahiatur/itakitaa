# itakitaa

Peer tutoring for Bangladeshi university students. One-on-one sessions with verified seniors, paid through bKash, held by the platform until the session is confirmed.

**Current status:** Milestone 10 — honest landing page, policy pages, mobile navigation and polish, and the production launch checklist. Environment integrations (Resend, R2, Pusher, Vercel) still need real credentials. See `docs/LAUNCH.md` and `docs/ADMIN_RUNBOOK.md`.

## Requirements

- Node.js 22.12 or newer (Vitest 5 and Vite 8 require it)
- A Supabase Postgres project
- npm

## First-time setup

### 1. Get the Supabase connection strings

In Supabase: **Project Settings → Database → Connection string**.

You need two URLs:

- **Runtime (`DATABASE_URL`)** — the **session pooler** on port `5432`. Append:
  `?connection_limit=1&connect_timeout=15&pool_timeout=20&sslmode=require`
- **Migrations (`DIRECT_URL`)** — the direct connection on port `5432`, or the same session pooler. Add `?sslmode=require` as well.

The transaction pooler on `6543` also works, but it was about **5x slower** per query in testing and caused prepared-statement errors. Use it only if your host needs serverless connection pooling. If you do, append `?pgbouncer=true&connection_limit=1&connect_timeout=15&pool_timeout=20&sslmode=require`.

If your database password contains characters like `@`, `#`, or `:`, URL-encode them. For example, `p@ss` becomes `p%40ss`.

Never commit these URLs.

### 2. Fill `.env`

Copy `.env.example` to `.env` (or edit your existing `.env`), then fill at least:

```env
DATABASE_URL="postgresql://...pooler.supabase.com:5432/postgres?connection_limit=1&connect_timeout=15&pool_timeout=20&sslmode=require"
DIRECT_URL="postgresql://...pooler.supabase.com:5432/postgres?sslmode=require"
NEXT_PUBLIC_APP_URL="http://localhost:3000"
NEXTAUTH_URL="http://localhost:3000"
```

To generate fresh secrets:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Use a **different** value for `NEXTAUTH_SECRET` and `CRON_SECRET`.

Leave `EMAIL_PROVIDER="console"` for local development. Verification and reset links will print in the terminal and save to `.emails/`.

Tutor photos and demo videos use local disk by default:

```env
STORAGE_DRIVER="local"
```

Files are written to `.uploads` (gitignored) and served by a dev-only media route. Production requires `STORAGE_DRIVER="r2"` plus `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, `R2_PRIVATE_BUCKET`, and `R2_PUBLIC_BASE_URL`. The app refuses the local driver in production.

### 3. Generate the client and apply the database migration

```bash
npm run prisma:generate
npm run prisma:deploy
```

This applies the committed migration, including the partial unique index that prevents double-booking.

For later schema changes during development, use `npm run prisma:migrate` instead.

### 4. Create your admin account

Add these to `.env` temporarily:

```env
ADMIN_EMAIL="you@example.com"
ADMIN_INITIAL_PASSWORD="a-long-password"
```

Then run:

```bash
npm run seed:admin
```

Log in, then use the **Forgot password?** link to set your own password, and remove `ADMIN_INITIAL_PASSWORD` from `.env`.

The script can also promote an existing account to `ADMIN` without changing its password.

### 5. Run the app

```bash
npm run dev
```

Open <http://localhost:3000>.

Check the database connection at <http://localhost:3000/api/health>.

## What to test locally

1. Register as a student with any email.
2. Open the verification link printed in the terminal.
3. Log in and confirm the dashboard says the email is verified.
4. Register a tutor with a university email (for example `you@student.sust.edu`). Free email providers are rejected for tutors.
5. Verify the tutor email, then open `/tutor/profile`.
6. Add a photo (under 5 MB), bio, one course, a demo video (under 50 MB), a rate from ৳150–৳350, and a `https://meet.google.com/…` link. Save a draft, then submit for review.
7. Check `/tutor/preview`: the Meet link should stay private.
8. Log in as the admin and open `/admin/tutors`. Approve the profile, or reject it with a note and watch the tutor resubmit.
9. Open `/admin` and confirm the queue counts reflect the pending or approved profile.
10. Request a password reset. The old session should be signed out after the reset.
11. Open `/search` and try the text box, university filter, female-only toggle, and price range. Confirm only approved, complete profiles appear and that the page never shows an email address or a Meet link.
12. Open a tutor profile from the results. An approved tutor with availability shows a real “Book a session” link; one without open slots keeps the disabled fallback. A pending or rejected profile returns the 404 page.
13. Book a slot, submit payment evidence on the booking page, then confirm it as the admin. The Meet link appears only after confirmation.
14. Open `/policies` and confirm the four policies are linked from the footer, signup, booking payment section, and the chat report dialog.
15. On a phone-width viewport, confirm the bottom navigation, the skip link, and that no page scrolls sideways.

### Optional: generate local search data

An empty database makes `/search` hard to evaluate. The opt-in dev seed creates labelled test tutors:

```bash
npm run seed:dev
```

It refuses to run when `NODE_ENV` or `VERCEL_ENV` is `production`, uses `@example.test` emails, labels every name with “(dev seed)”, and is safe to run repeatedly. With `STORAGE_DRIVER="local"` it also writes tiny placeholder photos and demo videos to `.uploads`. Seeded accounts share the password `dev-seed-only-123`.

To remove the seeded rows and their media, delete the users whose emails start with `dev-seed-` and their `tutor-media/<userId>` folders under `.uploads`. Never run this against a database that holds real users.

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` | Generate Prisma client and build for production |
| `npm run start` | Run the production build |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript, no emit |
| `npm run test` | Unit tests |
| `npm run test:integration` | Database integration tests (needs `TEST_DATABASE_URL`) |
| `npm run prisma:generate` | Regenerate Prisma client |
| `npm run prisma:deploy` | Apply committed migrations |
| `npm run prisma:migrate` | Create/apply a dev migration |
| `npm run prisma:studio` | Open Prisma Studio |
| `npm run seed:admin` | Create or promote the admin account |
| `npm run seed:dev` | Create labelled local search data (refuses production) |
| `npm run check:launch` | Check production environment readiness without printing secrets |

## Documentation

| File | Purpose |
|---|---|
| `docs/LAUNCH.md` | Production environment, Resend/R2/Pusher/Vercel setup, security headers, rate limits, soft-launch smoke |
| `docs/ADMIN_RUNBOOK.md` | Day-to-day admin operations, money queues, disputes, safety reports, incidents |
| `docs/BACKUP_AND_RECOVERY.md` | Backups, restore drills, secret rotation, and incident response |
| `docs/HANDOFF.md` | Current state and next steps |
| `docs/PROGRESS.md` | Milestone log and verification results |
| `docs/DECISIONS.md` | Locked product and engineering decisions |
| `docs/PAYMENTS_SPEC.md` | Money state machines and the manual bKash runbook |

## Common problems

**`P1001: Can't reach database server`**
Check the host, port, and password. If the password has special characters, URL-encode it. Try the session pooler URL on port `5432` for `DIRECT_URL`.

**`P3005: The database schema is not empty`**
You are pointing at a database that already has tables. For a fresh Supabase project, confirm you are using the right project. Do not reset a production database.

**No verification email**
Local email uses the console provider. Check the terminal running `npm run dev` and the `.emails/` folder. Set `EMAIL_PROVIDER=resend` and `RESEND_API_KEY` to send real email.

**Login says the password is wrong, but it isn't**
Check the terminal for Prisma connection errors such as `Can't reach database server` or `prepared statement ... does not exist`. The runtime `DATABASE_URL` should use the session pooler on port `5432` and end with `?connection_limit=1&connect_timeout=15&pool_timeout=20&sslmode=require`. Stop and restart `npm run dev` after changing `.env`.

**Pages feel slow on the first load**
The first request opens a database connection. With the session pooler, later page loads should be around half a second. If every page is slow, confirm `DATABASE_URL` uses port `5432`, not the slower transaction pooler on `6543`. In production, also check that `regions` in `vercel.json` matches the Supabase project region (both Sydney today, D092).

**`/admin` returns the 404 page**
You are logged in as a student or tutor. Only the account whose email matches `ADMIN_EMAIL` can open `/admin`. Log out and log in with the admin account. Student accounts intentionally get a 404 on admin routes.

**Upload fails or the video is rejected**
Photos must be JPG, PNG, or WebP under 5 MB. Demo videos must be MP4, WebM, or MOV under 50 MB. HTML and documents are rejected on purpose. In development, confirm `STORAGE_DRIVER="local"` and that `.uploads/` is writable. In production, the R2 buckets must allow the signed PUT and `R2_PUBLIC_BASE_URL` must point at the bucket's public host.

**`EPERM ... query_engine-windows.dll.node` during build**
Stop the dev server before running `npm run build`. Windows locks the Prisma engine while the dev server is running.

## Security note

The framework stack is Next.js 16.4.3 with React 19.3.1 (D030/D043), and
validation runs on Zod 4.6.7 (D044). The Next 14 critical advisory, the Zod 3
memory-exhaustion advisory, and the development-only Vitest/Vite advisories are
all gone; `npm audit` reports 0 vulnerabilities as of D046 (Node 22.12+, Vitest
5.0.5, Vite 8.3.5). None of these should be "fixed" by changing a production
setting.

Other rules:

- No secrets in code; `.env` is gitignored.
- Money is integer taka. Never use floats.
- Admin mutations must write an `AuditLog` row.
- Do not fake reviews, tutors, or activity counts.
