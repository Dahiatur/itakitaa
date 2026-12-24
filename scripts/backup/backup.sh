#!/usr/bin/env bash
# Nightly database backup with a restore test (D098). Run by .github/workflows/backup.yml.
# The repository is public, so job logs are too: never print rows, row counts,
# or raw psql/pg_restore errors (constraint errors can quote emails and phones).
set -euo pipefail
umask 077

: "${BACKUP_PASSPHRASE:?}" "${BACKUP_BUCKET:?}" "${PGUSER:?}" "${PGPASSWORD:?}" "${SCRATCH_URL:?}"
# SCRATCH_URL: an empty, disposable Postgres server's "postgres" database.
[ "${#BACKUP_PASSPHRASE}" -ge 16 ] || { echo "The backup password must be at least 16 characters."; exit 1; }

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
fail() { echo "BACKUP FAILED: $1" >&2; exit 1; }
quiet() { "$@" 2>"$work/err" || fail "$quiet_step"; }

# Supabase puts a project on one of several pooler hosts; use the one that answers.
export PGDATABASE="${PGDATABASE:-postgres}" PGPORT="${PGPORT:-5432}" PGCONNECT_TIMEOUT=20
for host in ${BACKUP_DB_HOSTS:?}; do
  if PGHOST=$host psql -XqtAc 'select 1' >/dev/null 2>"$work/err"; then export PGHOST=$host; break; fi
done
[ -n "${PGHOST:-}" ] || fail "cannot connect to the database (check the read-only login's password)"

counts_sql="select format('%s %s', tablename, (xpath('/row/c/text()', query_to_xml(format('select count(*) as c from public.%I', tablename), false, true, '')))[1]::text) from pg_tables where schemaname = 'public' order by tablename;"

# Count and dump from one snapshot, so people using the site can't cause a mismatch.
coproc SNAP { psql -XqtA -v ON_ERROR_STOP=1 2>"$work/snap.err"; }
echo "begin isolation level repeatable read read only; select pg_export_snapshot();" >&"${SNAP[1]}"
read -r -t 60 snapshot <&"${SNAP[0]}" || fail "could not take a snapshot"
echo "$counts_sql select 'END';" >&"${SNAP[1]}"
: >"$work/counts.live"
while read -r -t 120 line <&"${SNAP[0]}"; do
  [ "$line" = END ] && break
  echo "$line" >>"$work/counts.live"
done
[ "${line:-}" = END ] || fail "could not count the tables"
tables=$(wc -l <"$work/counts.live")
[ "$tables" -gt 0 ] || fail "found no tables"
quiet_step="pg_dump" quiet pg_dump --snapshot="$snapshot" --schema=public --format=custom --no-owner --no-privileges --file="$work/db.dump"
echo "commit; \\q" >&"${SNAP[1]}"

name="itakitaa-$(date -u +%Y%m%dT%H%M%SZ).dump.gpg"
export GNUPGHOME="$work/gnupg"; mkdir "$GNUPGHOME"
gpg_run() { gpg --batch --quiet --pinentry-mode loopback --passphrase-fd 3 "$@" 3<<<"$BACKUP_PASSPHRASE"; }
quiet_step="encrypt" quiet gpg_run --symmetric --cipher-algo AES256 --output "$work/$name" "$work/db.dump"
rm "$work/db.dump"

s3() { aws ${BACKUP_S3_ENDPOINT:+--endpoint-url "$BACKUP_S3_ENDPOINT"} "$@"; }
quiet_step="upload" quiet s3 s3 cp --only-show-errors "$work/$name" "s3://$BACKUP_BUCKET/daily/$name"

# Restore test on the copy as stored: download, decrypt, restore, compare.
quiet_step="download" quiet s3 s3 cp --only-show-errors "s3://$BACKUP_BUCKET/daily/$name" "$work/stored.gpg"
quiet_step="decrypt" quiet gpg_run --decrypt --output "$work/stored.dump" "$work/stored.gpg"
scratch="${SCRATCH_URL%/*}/restore_test"
export PGSSLMODE=disable # the test server is local to the job and has no SSL
# The runner prints the test server's log, and a failed restore would write rows into it.
quiet_step="silence test database log" quiet psql -Xq -v ON_ERROR_STOP=1 "$SCRATCH_URL" \
  -c "alter system set log_min_messages = 'panic'" \
  -c "alter system set log_min_error_statement = 'panic'" \
  -c 'select pg_reload_conf()' >/dev/null
quiet_step="prepare test database" quiet psql -Xq -v ON_ERROR_STOP=1 "$SCRATCH_URL" -c 'drop database if exists restore_test' -c 'create database restore_test'
# The dump creates the public schema itself.
quiet_step="prepare test database" quiet psql -Xq -v ON_ERROR_STOP=1 "$scratch" -c 'drop schema public'
quiet_step="restore" quiet pg_restore --exit-on-error --no-owner --no-privileges --dbname="$scratch" "$work/stored.dump"
quiet_step="count restored rows" quiet psql -XqtA -v ON_ERROR_STOP=1 "$scratch" -c "$counts_sql" >"$work/counts.restored"
cmp -s "$work/counts.live" "$work/counts.restored" || fail "the restored copy does not match the database"

# The first good backup of each month is also kept as the monthly copy.
month=$(date -u +%Y%m)
have=$(s3 s3api list-objects-v2 --bucket "$BACKUP_BUCKET" --prefix "monthly/itakitaa-$month" --query 'length(Contents || `[]`)' --output text 2>"$work/err") || fail "list monthly copies"
if [ "$have" = 0 ]; then
  quiet_step="monthly copy" quiet s3 s3 cp --only-show-errors "$work/$name" "s3://$BACKUP_BUCKET/monthly/$name"
fi

echo "Backup OK: $tables tables restored and matched, $(wc -c <"$work/$name") bytes stored as daily/$name"
