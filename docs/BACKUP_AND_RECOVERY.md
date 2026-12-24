# Backup, restore, and incident recovery

This is the practical recovery plan for itakitaa. It assumes the production
stack in `docs/LAUNCH.md`: Supabase Postgres, Cloudflare R2, Resend, Pusher, and
Vercel. Nothing here replaces checking the provider dashboards for the current
plan limits before launch.

## 1. What has to survive

| Asset | Where it lives | If it is lost |
|---|---|---|
| Users, bookings, payments, refunds, payouts, messages, reviews, disputes, flags, audit rows | Supabase Postgres | Money and safety history is gone; this is the highest-risk loss |
| Photos and demo videos | Cloudflare R2, keys referenced by `User.avatarKey` and course rows | Profiles lose media; the database still has the keys |
| Environment variables and secrets | Vercel project settings (production source of truth) | The app cannot boot or sign sessions; rotate and re-enter |
| Code | GitHub `origin/main` | Redeploy the last known-good commit |

R2 and Vercel are not the system of record for money. The database is. Protect
and test the database restore first.

## 2. Postgres backups

Supabase's free plan has no automatic backups. The nightly workflow
`.github/workflows/backup.yml` (D098) is the backup: it dumps the database,
encrypts it, stores it in the private R2 bucket `itakitaa-backups`, restores
that stored copy into a throwaway database and compares row counts.

### One-time setup

1. **Cloudflare → R2:** create the bucket `itakitaa-backups` (no public access).
2. In the bucket's settings add **bucket lock rules**: prefix `daily/` 30 days,
   prefix `monthly/` 90 days. Add **lifecycle rules** that delete `daily/` after
   35 days and `monthly/` after 100 days.
3. **R2 → Manage API tokens:** create a token with *Object Read & Write* for
   that bucket only.
4. **Supabase → SQL editor:** run `scripts/backup/read-only-role.sql` once, then
   `alter role backup_reader password '<new long password, letters and digits>';`
5. **GitHub → Settings → Secrets and variables → Actions.** Secrets:
   `BACKUP_DB_PASSWORD`, `BACKUP_PASSPHRASE` (16+ characters),
   `BACKUP_R2_ACCESS_KEY_ID`, `BACKUP_R2_SECRET_ACCESS_KEY`. Variables:
   `R2_ACCOUNT_ID`, then `BACKUP_ENABLED` = `true`.
6. **Actions → Database backup → Run workflow.** It must end with `Backup OK`.

**Keep `BACKUP_PASSPHRASE` in a password manager and on paper.** GitHub cannot
show it again, and without it no copy can be opened.

### Extra dump before a risky change

Run the workflow by hand (step 6) before a production migration.

## 3. Restore drill

Never restore over production. Only trust a copy from a run that ended with
`Backup OK` (a copy that failed its restore test is still stored). Download it from Cloudflare (R2 → the bucket
→ `daily/` or `monthly/`), then restore it into an empty database:

```bash
gpg --decrypt --output itakitaa.dump itakitaa-YYYYMMDDTHHMMSSZ.dump.gpg
psql -d "$EMPTY_DATABASE_URL" -c "drop schema public"   # the dump recreates it
pg_restore --exit-on-error --no-owner --no-privileges \
  --dbname "$EMPTY_DATABASE_URL" itakitaa.dump
```

Use PostgreSQL 17 tools or newer. Delete `itakitaa.dump` afterwards: it is not
encrypted. Every table has row level security on with no policies, so the app
must connect as the tables' owner (as it does today).

Then check that migrations and data agree:

```bash
DATABASE_URL="$EMPTY_DATABASE_URL" npx prisma migrate status
```

Sanity queries (expect the same shape as production, not zero):

```sql
select count(*) from "User";
select status, count(*) from "Booking" group by status order by status;
select status, count(*) from "Payment" group by status order by status;
select count(*) from "Refund" where status = 'PENDING';
select count(*) from "Payout" where status = 'PENDING';
select max("createdAt") from "AuditLog";
```

Finally, point a preview deployment at the restored database and sign in with a
known test account. A row count alone does not prove the app can use the data.

Record the date, dump name, restore duration, and any surprises in
`docs/PROGRESS.md`. A restore that has never been rehearsed is a hope, not a
plan.

## 4. R2 media

- Keep the bucket private except for the public media host; do not delete or
  rename the bucket to "clean up".
- Enable object versioning and a lifecycle policy if the plan supports them.
  Versioning protects against overwrite and delete.
- A media loss does not corrupt bookings or money. Re-uploading a profile photo
  or demo video is an acceptable recovery; rewriting database keys by hand is
  not.
- Optionally mirror the bucket to a second bucket with `rclone sync` on a
  schedule. Test one restore of a single object before relying on the mirror.

## 5. Secrets and configuration

- Vercel project settings are the production source of truth. Keep a sealed copy
  in the team password manager, never in the repository, a dump, or chat.
- `NEXTAUTH_SECRET` and `CRON_SECRET` must be different (the launch check
  enforces this). Rotating `NEXTAUTH_SECRET` signs everyone out, which is the
  intended containment step after a session compromise.
- Rotate in this order and redeploy once: database password, `NEXTAUTH_SECRET`,
  `CRON_SECRET`, R2 keys, Resend key, Pusher keys. Update the scheduler with the
  new cron secret.
- After rotating the database password, update both `DATABASE_URL` and
  `DIRECT_URL`, then run `npm run check:launch` again.

## 6. Cadence

| When | Action |
|---|---|
| Nightly | Automatic backup with restore test |
| Before every migration or risky deploy | Run the backup workflow by hand |
| Every three months | Open a downloaded copy with the saved password (restore drill) |
| After any incident | Run the backup workflow before repairs |
| After a provider plan change | Re-check Supabase backup retention and PITR |

## 7. Incident response

### Severity

| Level | Examples | Response |
|---|---|---|
| SEV1 | Data loss, suspected breach, wrong money paid twice, production down | Act immediately, pause writes where safe, page the owner |
| SEV2 | Login, email, chat, uploads, or cron broken; one queue stuck | Fix within the day, keep the honest fallback running |
| SEV3 | Cosmetic issue, one page wrong, slow non-critical request | Normal backlog |

### First 15 minutes

1. Write down the time, what users see, and the last deploy or migration.
2. Capture evidence before changing anything: Vercel logs, Supabase logs, the
   relevant audit rows, failing request IDs. Do not delete rows.
3. Contain:
   - Suspected data corruption: disable the cron schedule and stop admin money
     actions until the scope is known.
   - Suspected session or secret compromise: rotate the affected secrets
     (section 5).
   - Bad deploy: promote the previous Vercel deployment; do not hand-roll a
     database rollback.
4. If money moved incorrectly, keep the payment, refund, payout, and audit rows
   intact. Record the correction separately and tell the owner before any
   compensating payment.
5. Tell affected users only after the facts are checked. Use the support contact
   in `NEXT_PUBLIC_SUPPORT_EMAIL` / `SUPPORT_WHATSAPP`. Never guess or blame a
   provider in user-facing copy.

### Suspected personal-data breach

1. Treat it as SEV1. Preserve logs and scope it: which accounts, which fields,
   how it happened, whether it is still happening.
2. Rotate secrets and invalidate sessions. For a single compromised account, use
   the admin suspend/ban and session-invalidation path; do not edit rows in SQL.
3. Follow the Privacy policy and any legal advice about notifying users and the
   regulator. Do not promise a timeline you cannot keep.
4. Write the postmortem before closing the incident.

### Postmortem (within 48 hours)

- Timeline in UTC, impact, root cause, detection gap, and what users saw.
- What worked and what did not in this plan.
- Concrete follow-up actions with an owner and a date.
- Update this file and `docs/ADMIN_RUNBOOK.md` if the drill or incident exposed a
  gap.

## 8. Rollback rules

- Code: promote the previous Vercel deployment (`docs/LAUNCH.md` section 11).
- Migrations: this project only adds columns and enum values during soft launch.
  Roll forward with a small fix; do not write a down-migration under pressure.
- Email and storage: fix the provider. Production deliberately refuses the
  console email and local storage fallbacks.
- Cron: run `/api/cron/tick` manually with the real secret until the schedule is
  restored. It is idempotent.
- Chat: leave polling running while Pusher is fixed.

## 9. Do not

- Do not restore a dump over the live database.
- Do not delete bookings, payments, messages, reviews, reports, or audit rows to
  "clean up" an incident. Use status fields.
- Do not keep dumps in the repository or the app's own buckets, or unencrypted
  anywhere.
- Do not rotate one half of a credential pair and leave the rest pointing at the
  old value.
- Do not claim a backup exists until you have seen it and restored it once.
