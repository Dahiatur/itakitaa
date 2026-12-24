# Running on Cloudflare Workers

The same code builds for Vercel and for Cloudflare Workers (D100). Vercel is the
live host. Nothing here is deployed until someone runs `npm run cf:deploy`.

## Commands

| Command | What it does |
|---|---|
| `npm run cf:build` | Builds the Worker into `.open-next/` |
| `npm run cf:preview` | Runs that build locally in Cloudflare's runtime (`localhost:8787`) |
| `npm run cf:deploy` | Builds and deploys. Needs a Cloudflare login. `-- --env preview` for the test copy |
| `npm run test:integration:workers` | Runs the database tests over the driver Workers use |

`cf:preview` reads its variables from `.dev.vars` (same format as `.env`, not
committed). `STORAGE_DRIVER=local` and `EMAIL_PROVIDER=console` are refused, as in
any production build.

## What differs from Vercel

`next.config.js` swaps these files in when `DEPLOY_TARGET=cloudflare`, which only
the `cf:*` scripts set:

| Part | Vercel | Cloudflare |
|---|---|---|
| Database client | `src/lib/db.ts`, Prisma's native engine | `src/lib/db-cloudflare.ts`, one client per request over `pg` |
| Files in `public/` read by code | `src/lib/public-file.ts`, from disk | `src/lib/public-file-cloudflare.ts`, from static assets |
| Pusher's HTTP client | `node-fetch` | built-in fetch |
| Browser error reports | Sentry's own server hook | the `/sentry-tunnel` route |
| Visitor address for rate limits | `x-forwarded-for` | `cf-connecting-ip` |
| Region | `vercel.json` | `placement` in `wrangler.jsonc` |
| Platform settings on public pages | cached for up to 5 minutes | read from the database on each request |

## Moving the live site

Vercel stays live until step 5.

### 1. Database connections (Hyperdrive)

Hyperdrive keeps connections open near the database and handles the encrypted
connection to Supabase. Make one for the test copy, pointing at a database that is
**not** the live one, and one for the live site:

```bash
npx wrangler hyperdrive create itakitaa-preview-db --caching-disabled \
  --connection-string="<test database URL>"
npx wrangler hyperdrive create itakitaa-db --caching-disabled \
  --connection-string="<live database URL>"
```

- **Keep `--caching-disabled`.** By default Hyperdrive answers repeated reads from a
  copy up to 60 seconds old, so a booked slot or a payment could show its old state.
- Use Supabase's **direct** connection string (`db.<ref>.supabase.co`), not a pooler
  one; Cloudflare asks for this. If Hyperdrive can't reach it, use the session pooler
  with `--origin-connection-limit` well under its 15 clients (D095).

Put each id in its own place in `wrangler.jsonc`: the test one under `env.preview`,
the live one at the top level. A Hyperdrive binding wins over `DATABASE_URL`. Without
one the Worker connects with `DATABASE_URL` directly, which has not been tried
against Supabase.

The database must run in UTC (checked on 2026-12-24: the live one does). In any other
time zone the Cloudflare driver saves every time wrongly, so `/api/health` answers
503 with `"db":"not-utc"`.

### 2. Variables

- **When building** (`cf:build`, `cf:deploy`): every `NEXT_PUBLIC_*`, `R2_ACCOUNT_ID`
  and `R2_PUBLIC_BASE_URL` (security headers), `DATABASE_URL` (the "not found" page
  reads the settings) and the optional `SENTRY_*` values. A change needs a new build.
- **On the Worker:** everything the app reads, including the `NEXT_PUBLIC_*` values
  again. That is `LAUNCH.md` section 1 plus `ADMIN_TOTP_KEY`, `NEXT_PUBLIC_SENTRY_DSN`
  and, for Gmail, `EMAIL_PROVIDER=smtp`, `SMTP_USER` and `SMTP_PASS`. Add each with
  `npx wrangler secret put <NAME>` (`--env preview` for the test copy).

`NEXT_PUBLIC_DEPLOY_ENV` is set by the scripts and `wrangler.jsonc`.

Vercel does not show saved values, so each one is entered again from its source:

- `ADMIN_TOTP_KEY`: a new value makes every admin set up two-factor login again.
- `NEXTAUTH_SECRET`: a new value logs everyone out once.

Deploy from a clean checkout without a `.env` file. OpenNext copies `.env` values into
the Worker and uses them wherever a secret is missing.

### 3. Test copy

`npm run cf:deploy -- --env preview` puts it on a free `workers.dev` address. Check
what a local run can't: the Supabase connection, response times from Bangladesh, CPU
time per request (the free plan allows 10 ms), and Gmail sending. Then go through
signup, booking, payment, admin login, a photo upload, a class file, chat between two
browsers and an error reaching Sentry.

### 4. Services that know the site's address

- Google sign-in: add `https://<domain>/api/auth/callback/google`.
- R2: add the domain to the CORS rule of both buckets.
- Supabase `pg_cron` job `cron-tick`: change the URL. It must call one site only.
- UptimeRobot, `NEXTAUTH_URL` and `NEXT_PUBLIC_APP_URL`: the new domain.

### 5. Switch

Before pointing the domain at the Worker, add it to the Vercel project too and set
Vercel's `NEXTAUTH_URL` and `NEXT_PUBLIC_APP_URL` to it, then redeploy there. Going
back is then only a DNS change. After the switch, watch Sentry and `/api/health` for a
day, then turn Vercel off.

## Known limits

- `src/proxy.ts` support in OpenNext is marked experimental. It only redirects;
  pages and API routes check the login and admin role themselves.
- Rate limits are kept in memory per running copy, as on Vercel.
- Next.js can only be upgraded to versions `@opennextjs/cloudflare` accepts.
