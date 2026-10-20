# itakitaa

Peer tutoring for Bangladeshi university students. One-on-one sessions with verified seniors, paid through bKash, held by the platform until the session is confirmed.

**Current status:** Milestone 1 — accounts, email verification, roles, database schema, and CI. Tutor profiles and search come next.

## Requirements

- Node.js 20 or newer
- A Supabase Postgres project
- npm

## First-time setup

### 1. Get the Supabase connection strings

In Supabase: **Project Settings → Database → Connection string**.

You need two URLs:

- **Runtime (`DATABASE_URL`)** — the transaction pooler on port `6543`. Append:
  `?pgbouncer=true&connection_limit=1`
- **Migrations (`DIRECT_URL`)** — the direct connection on port `5432` (or the session pooler on `5432` if your network cannot use the direct IPv6 host).

If your database password contains characters like `@`, `#`, or `:`, URL-encode them. For example, `p@ss` becomes `p%40ss`.

Never commit these URLs.

### 2. Fill `.env`

A local `.env` already exists with placeholder database URLs and generated secrets. Replace at least:

```env
DATABASE_URL="postgresql://...pooler.supabase.com:6543/postgres?pgbouncer=true&connection_limit=1"
DIRECT_URL="postgresql://...supabase.co:5432/postgres"
NEXT_PUBLIC_APP_URL="http://localhost:3000"
NEXTAUTH_URL="http://localhost:3000"
```

To generate fresh secrets:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Use a **different** value for `NEXTAUTH_SECRET` and `CRON_SECRET`.

Leave `EMAIL_PROVIDER="console"` for local development. Verification and reset links will print in the terminal and save to `.emails/`.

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
5. Log in as the admin and open `/admin`.
6. Request a password reset. The old session should be signed out after the reset.

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` | Generate Prisma client and build for production |
| `npm run start` | Run the production build |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript, no emit |
| `npm run test` | Unit tests |
| `npm run prisma:generate` | Regenerate Prisma client |
| `npm run prisma:deploy` | Apply committed migrations |
| `npm run prisma:migrate` | Create/apply a dev migration |
| `npm run prisma:studio` | Open Prisma Studio |
| `npm run seed:admin` | Create or promote the admin account |

## Common problems

**`P1001: Can't reach database server`**
Check the host, port, and password. If the password has special characters, URL-encode it. Try the session pooler URL on port `5432` for `DIRECT_URL`.

**`P3005: The database schema is not empty`**
You are pointing at a database that already has tables. For a fresh Supabase project, confirm you are using the right project. Do not reset a production database.

**No verification email**
Local email uses the console provider. Check the terminal running `npm run dev` and the `.emails/` folder. Set `EMAIL_PROVIDER=resend` and `RESEND_API_KEY` to send real email.

**`EPERM ... query_engine-windows.dll.node` during build**
Stop the dev server before running `npm run build`. Windows locks the Prisma engine while the dev server is running.

## Security note

The project is currently on Next.js 14 because that is the locked stack. `npm audit` reports advisories against Next 14 with a fix only in Next 16 (React 19 migration). The app does not use `next/image`, rewrites, Server Actions, or a custom server, which limits exposure, but **the framework should be upgraded before public launch**. Track this as a pre-launch task.

Other rules:

- No secrets in code; `.env` is gitignored.
- Money is integer taka. Never use floats.
- Admin mutations must write an `AuditLog` row.
- Do not fake reviews, tutors, or activity counts.
