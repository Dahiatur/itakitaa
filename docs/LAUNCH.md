# Soft-launch checklist

This is the production runbook for M10. It covers what must be configured, how
to verify each integration, and what is still a human step.

The app refuses two unsafe production settings by design:

- `EMAIL_PROVIDER=console` throws in production.
- `STORAGE_DRIVER=local` throws in production.

Run the automated configuration check before every production deploy:

```bash
npm run check:launch
```

It prints PASS/WARN/FAIL for each requirement and exits non-zero on a failure. It
never prints secret values. With development values it warns instead of failing.

---

## 1. Environment variables on Vercel

Set these in **Project → Settings → Environment Variables** for Production (and
separately for Preview, with a **non-production database**).

| Variable | Production value |
|---|---|
| `DATABASE_URL` | Supabase **session pooler**, port `5432`, `?connection_limit=1&connect_timeout=15&pool_timeout=20&sslmode=require` |
| `DIRECT_URL` | Direct or session-pooler URL used by `prisma migrate deploy` |
| `NEXT_PUBLIC_APP_URL` | `https://<your-domain>` (no trailing slash) |
| `NEXTAUTH_URL` | Same origin as `NEXT_PUBLIC_APP_URL` |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Optional. Google OAuth web client; redirect URI `<NEXTAUTH_URL>/api/auth/callback/google` (D053) |
| `NEXTAUTH_SECRET` | 32+ random bytes, hex; different from `CRON_SECRET` |
| `EMAIL_PROVIDER` | `resend` |
| `RESEND_API_KEY` | Resend API key for the verified domain |
| `EMAIL_FROM` | `itakitaa <hello@your-domain>` on the verified domain |
| `NEXT_PUBLIC_SUPPORT_EMAIL` | A monitored inbox; falls back to the `EMAIL_FROM` address |
| `SUPPORT_WHATSAPP` | Real support number, digits only |
| `PLATFORM_BKASH_NUMBER` | Real platform bKash number used for manual payments |
| `ADMIN_EMAIL` | The admin account email |
| `STORAGE_DRIVER` | `r2` |
| `R2_ACCOUNT_ID` | Cloudflare account ID |
| `R2_ACCESS_KEY_ID` | R2 API token access key |
| `R2_SECRET_ACCESS_KEY` | R2 API token secret |
| `R2_BUCKET` | Bucket name, for example `itakitaa-media` |
| `R2_PRIVATE_BUCKET` | Second bucket with public access off, for class materials, for example `itakitaa-private` |
| `R2_PUBLIC_BASE_URL` | Public bucket host, `https://media.your-domain` |
| `PUSHER_APP_ID` | Pusher Channels app id |
| `PUSHER_SECRET` | Pusher secret |
| `NEXT_PUBLIC_PUSHER_KEY` | Pusher key |
| `NEXT_PUBLIC_PUSHER_CLUSTER` | For example `ap2` |
| `CRON_SECRET` | 32+ random bytes, hex; different from `NEXTAUTH_SECRET` |
| `PAYMENT_PROVIDER` | `manual` (the merchant API is M11 and must stay off) |

Generate secrets with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

`R2_PUBLIC_BASE_URL` is also used to allow media in the Content-Security-Policy.
If it is missing or wrong, photos and demo videos will be blocked by the browser
even though the upload succeeded.

Never point a Preview deployment at the production database. Preview builds run
the same writes as production.

---

## 2. Resend (email)

1. Create the Resend account and add the sending domain.
2. Add the DNS records Resend shows: SPF, DKIM, and (recommended) a DMARC record
   such as `v=DMARC1; p=none; rua=mailto:support@<your-domain>` while warming up.
3. Wait for the domain to show **Verified**.
4. Create an API key limited to sending, then set `RESEND_API_KEY`,
   `EMAIL_PROVIDER=resend`, and `EMAIL_FROM`.
5. Set `NEXT_PUBLIC_SUPPORT_EMAIL` to a monitored inbox.
6. Send a real verification email to an external address, click the link on a
   phone, and confirm the account becomes verified.
7. Trigger a password reset and confirm the link works once and expires.
8. Check Resend's log for delivered/bounced events. Add a bounce webhook later if
   deliverability becomes a problem; it is not part of M10.

The console provider is intentionally blocked in production. If email is not
configured, signup verification and all reminders stop.

Verification and reset tokens are stored hashed. A failed send is retried by the
cron task up to three times using the stored rendered payload (M7).

---

## 3. Cloudflare R2 (photos, demo videos, class materials)

1. Create two buckets, for example `itakitaa-media` (public) and
   `itakitaa-private` (class materials, public access stays off).
2. Create an R2 API token with **Object Read & Write** for those two buckets only.
3. Set `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`
   and `R2_PRIVATE_BUCKET`.
4. Enable public access on the media bucket only. Prefer a **custom domain**
   (`media.your-domain`) over the shared `r2.dev` host, which is rate-limited and
   not meant for production. Set `R2_PUBLIC_BASE_URL` to that `https://` origin.
5. Add this CORS policy to **both** buckets so the browser can PUT to the
   presigned URL (R2 does not support POST form uploads):

```json
[
  {
    "AllowedOrigins": ["https://<your-domain>"],
    "AllowedMethods": ["PUT"],
    "AllowedHeaders": ["content-type", "if-none-match"],
    "MaxAgeSeconds": 3600
  }
]
```

   Add `http://localhost:3000` to the origins only if you are testing R2 from
   development.

6. Set `STORAGE_DRIVER=r2` and redeploy.
7. Smoke test: log in as a tutor, upload a real JPG/PNG photo and an MP4 demo
   video, save, then open `/tutor/preview` and the public profile. Confirm both
   media URLs load from the `R2_PUBLIC_BASE_URL` host.
8. Confirm a `text/html` upload is rejected and a file over the size limit fails
   with the warm message.

Uploads are rejected unless the key is
`tutor-media/<userId>/<photo|video>/<uuid>.<ext>`, the type is allowed, the size
fits, and the magic bytes match. The browser never decides those rules alone.

---

## 4. Pusher (realtime chat)

1. Create a Channels app; choose the closest cluster (`ap2` for Bangladesh).
2. Enable **private channels**. The app authorizes the channel through
   `POST /api/chat/auth`; there is no public channel.
3. Set `PUSHER_APP_ID`, `PUSHER_SECRET`, `NEXT_PUBLIC_PUSHER_KEY`, and
   `NEXT_PUBLIC_PUSHER_CLUSTER`. A partial configuration fails loudly at runtime
   and in `check:launch`.
4. Redeploy and open a booking chat in two browsers with different accounts.
   A message sent on one side should appear on the other within a second or two,
   without waiting for the polling fallback.
5. In Pusher's debug console, confirm the subscription is to
   `private-booking-<bookingId>` and that an unauthorized third account is
   rejected.
6. Stop one browser's network briefly. The client falls back to polling and
   recovers; messages are persisted before any realtime trigger, so nothing is
   lost.

With Pusher absent, chat still works on the 8-second non-overlapping poll. That
is a fallback, not the launch configuration.

---

## 5. Vercel

1. Import the repository. Framework preset: **Next.js**. Node: **20.x**.
2. Build command: `npm run build` (runs `prisma generate` first).
3. The function region comes from `vercel.json` (`syd1`, Sydney), because the
   database is in `ap-southeast-2`. Keep the two together: one page makes 4 to
   30 database calls. If the database moves, change `regions` with it.
4. Add every variable from section 1 to Production.
5. Deploy, then run migrations from a machine with `DIRECT_URL`:

   ```bash
   npm run prisma:deploy
   npm run seed:admin
   ```

   `seed:admin` creates or promotes `ADMIN_EMAIL`. Set the password through the
   normal reset flow, then remove `ADMIN_INITIAL_PASSWORD` if you used it.

### Cron

`/api/cron/tick` is the single entry point.

**Current setup (2026-12-17):** a Supabase `pg_cron` job named `cron-tick`
(`*/10 * * * *`) calls `https://itakitaa.vercel.app/api/cron/tick` through
`pg_net`, with the bearer token read from the Supabase Vault secret `cron_secret`.
That value equals Vercel's `CRON_SECRET`; to rotate, update both. Check runs with
`select * from cron.job_run_details order by start_time desc limit 5;` and
`select status_code, content from net._http_response order by created desc limit 5;`.
The GitHub Actions workflow `.github/workflows/cron-tick.yml` (D071) is a backup:
it skips until the repository secret `CRON_SECRET` is set, and every task is safe
to run twice if both run. The options below are alternatives.

Other options:

**Vercel Pro** — copy the example into the repo root before deploying:

```bash
cp deploy/vercel.cron.pro.json vercel.json
```

**Vercel Hobby** — Hobby does not allow a 5-minute schedule. Use the daily Vercel
cron plus an external scheduler for the 5-minute work:

```bash
cp deploy/vercel.cron.hobby-daily.json vercel.json
```

Then point cron-job.org (or similar) at:

```text
https://<your-domain>/api/cron/tick?secret=<CRON_SECRET>
```

Every task is idempotent; a delayed sweep never sells a held slot twice. Run the
authenticated endpoint twice by hand and compare counts before trusting the
schedule.

The committed `vercel.json` sets only the region (D092). The two examples keep
that setting and add a cron; copying one over it is safe.

---

### Monitoring and alerts (D072)

Alerts go to itakitaa.com@gmail.com.

1. **Sentry (errors and the cron heartbeat).** Sign up free at sentry.io with
   that address, create a project of type **Next.js**, and copy its DSN. In
   Vercel set `NEXT_PUBLIC_SENTRY_DSN` (production and preview), then redeploy.
   For readable stack traces also set `SENTRY_ORG`, `SENTRY_PROJECT` and an
   organization auth token in `SENTRY_AUTH_TOKEN`. Errors email the owner by
   default (Settings > Account > Notifications > Issue alerts). Filter alerts to
   `environment:production` so preview deploys don't page anyone. The
   `cron-tick` monitor appears after the first scheduled run.
2. **UptimeRobot (is the site up).** Sign up free at uptimerobot.com with the
   same address. Add an HTTP(s) monitor for
   `https://<domain>/api/health`, every 5 minutes, alert contact = that email.
   Optionally a second monitor for the home page. A 503 from `/api/health`
   means the database is unreachable.
3. **Test it.** Use each service's test-notification option and confirm the
   email arrives (check spam the first time).

## 6. Security headers

`next.config.js` sends these on every response:

- `Content-Security-Policy` — `default-src 'self'`, no framing, no objects,
  `form-action 'self'`, Pusher websockets, and only the configured R2 origin for
  images/media. `'unsafe-inline'` is required for the App Router bootstrap and
  Tailwind inline styles; `'unsafe-eval'` is added in development only.
- `Strict-Transport-Security` in production only.
- `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`,
  `Referrer-Policy: strict-origin-when-cross-origin`,
  `Cross-Origin-Opener-Policy: same-origin`,
  `Cross-Origin-Resource-Policy: same-origin`, `Origin-Agent-Cluster: ?1`,
  `X-Permitted-Cross-Domain-Policies: none`, `X-DNS-Prefetch-Control: off`, and a
  restrictive `Permissions-Policy` (including `browsing-topics=()`).

Verify after deploy:

```bash
curl -sI https://<your-domain>/ | grep -iE "content-security|strict-transport|frame|referrer|permissions|cross-origin|origin-agent|cross-domain"
```

If a new third-party script, image host, or websocket host is added, update
`config/security-headers.js` and its unit tests in the same change.

---

## 7. Rate limits

The in-memory limiter is per server instance. It is best-effort on Vercel, not a
security boundary. Database checks cover the sensitive paths: login lockout,
resend cooldown, and the message timestamp count. The limiter caps its bucket
map (2,000 keys, expired entries pruned first) so a spray of unique keys cannot
grow memory without bound.

| Action | Limit |
|---|---|
| Register, verify, resend verification, forgot/reset password | per IP (see route) |
| Tutor profile save | 60/hour |
| Tutor submit | 10/hour |
| Media presign and local upload | per user (see route) |
| Availability writes | per user (see route) |
| Create booking | per user (see route) |
| Submit payment evidence | per user (see route) |
| Cancel unpaid hold | 20/hour |
| Cancel a confirmed booking | per user (see route) |
| Completion confirmation | per user (see route) |
| Open a dispute | 5/hour |
| Send a chat message | 20/minute, plus a database count |
| Pusher private-channel auth | 60/minute per user |
| Submit a safety report | 5/hour |
| Post a review | 10/hour |
| Open a Meet link | 30/10 minutes |
| Admin mutations | guarded by `requireAdmin()`, not rate-limited |

Review this list if an endpoint becomes a target. Do not remove the database
checks in favour of the in-memory limiter.

---

## 8. Data hygiene before the first real user

- `npm run seed:dev` must never run against production. It refuses when
  `NODE_ENV` or `VERCEL_ENV` is `production`; keep that guard.
- Confirm no `@example.test` accounts exist:

  ```sql
  SELECT count(*) FROM "User" WHERE email LIKE '%@example.test';
  ```

  Expected: `0`.
- Confirm no "(dev seed)" tutor names exist.
- Confirm the landing page shows no number the database cannot prove. It reads
  approved tutors, visible reviews, and completed-session counters only.
- Remove `.uploads/` and `.emails/` from any machine used to build a production
  bundle; both are gitignored and dev-only.
- Confirm `robots.txt` and `sitemap.xml` are reachable and list only public
  pages, policy pages, and approved tutor slugs.
- Confirm `/admin` returns 403 for a signed-in student and redirects to login for
  a signed-out visitor.

---

## 9. Soft-launch smoke (two real accounts + admin)

Use small real amounts. Do not skip the money steps.

1. `npm run check:launch` passes (or only has known warnings).
2. `/api/health` returns `ok: true`.
3. Register a real student and a real tutor with a university email; verify both.
4. Tutor uploads a real photo, demo video, course, rate, Meet link; submits.
5. Admin approves. The profile appears on the landing page and in search.
6. Student books a real future slot and pays the exact amount by bKash.
7. Admin confirms; both receive email; the Meet link appears only after
   confirmation.
8. Chat both ways; send a message with a phone number and confirm the keyword
   flag reaches `/admin/flags`. Do not punish on the flag alone.
9. Submit a safety report; confirm `/admin/reports` and the transcript.
10. Complete the session from both sides; exactly one payout appears.
11. Admin pays the payout by bKash and records the transaction ID.
12. Student leaves one review; it appears on the public profile.
13. Cancel a second confirmed booking under the policy and send the refund.
14. Run `/api/cron/tick` twice with the real secret; the second run adds no
    payout, refund, email, or reminder.
15. Confirm email deliverability, R2 media, Pusher delivery, and that no console
    email or local media URL is used.
16. On a real 390px phone (not only desktop emulation), check landing, search,
    profile, signup, booking, payment, chat, and policies: no horizontal scroll,
    readable text, comfortable taps, and the bottom navigation does not cover
    content.

---

## 10. Mobile Lighthouse

Run Lighthouse in Chrome DevTools on a **mobile** profile against the deployed
landing page and `/search`. "Reasonable" for this launch means:

- Performance: 85+ on a throttled mobile profile. There is no `next/image`
  optimizer and no external font request; keep both true at launch to protect
  this score.
- Accessibility: 95+. Check colour contrast, form labels, the skip link, and
  tap-target sizes if the score drops.
- Best Practices / SEO: 95+.

Tutor photos are plain `<img>` elements. If a large upload is slow, resizing on
upload is a future improvement, not an M10 change.

---

## 11. Rollback

1. Vercel → Deployments → promote the previous good deployment.
2. Do not roll back database migrations by hand. M7 and M8 migrations are
   additive; a code rollback that ignores the new columns is safe.
3. If email is broken, fix Resend rather than switching to console (production
   refuses it).
4. If R2 is broken, fix the bucket/CORS/public URL rather than switching to local
   storage (production refuses it).
5. If Pusher is broken, chat keeps working on polling; investigate without taking
   chat down.
6. If cron is broken, run the endpoint manually with the secret until the
   schedule is fixed.

Backups, restore drills, secret rotation, and incident severity are in
`docs/BACKUP_AND_RECOVERY.md`. Read it before the first production migration.

---

## 12. Remaining manual launch steps

These cannot be completed from the repository and are **not** verified yet:

- [ ] Provision Resend, verify the domain, and send a real email.
- [ ] Provision R2, configure CORS and the public host, and run a real upload.
- [ ] Provision Pusher and verify live delivery with two browsers.
- [ ] Create the Vercel project and set production environment variables.
- [ ] Apply migrations with `npm run prisma:deploy` and seed the admin.
- [ ] Set the real platform bKash number and support contact.
- [ ] Run the two-account money smoke with real amounts.
- [ ] Confirm the cron schedule on the chosen Vercel plan (or external scheduler).
- [ ] Confirm the Supabase backup retention window and complete one restore drill
      into a scratch database (`docs/BACKUP_AND_RECOVERY.md`).
- [ ] Run Lighthouse on a real phone and fix anything below the targets.

The Next.js 16 / React 19 upgrade (D030), the Zod 4 migration (D044), and the
Node 22 + Vitest 5 tooling migration (D046) are done in the repository.
`npm audit` reports 0 vulnerabilities, so no runtime or development advisory
remains. None of that is fixed by a production environment variable.

Never invent a successful integration in release notes. If a step above is not
done, say so and keep the fallback honest.
