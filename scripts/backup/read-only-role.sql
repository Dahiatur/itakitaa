-- D098: the login the nightly backup uses. Run once on the production database.
-- Set its password separately, by hand, and never commit it:
--   alter role backup_reader password '...';
create role backup_reader login bypassrls;
alter role backup_reader set default_transaction_read_only = on;
grant usage on schema public to backup_reader;
grant select on all tables in schema public to backup_reader;
grant select on all sequences in schema public to backup_reader;
-- Tables added by later migrations (run as postgres) are readable too.
alter default privileges for role postgres in schema public grant select on tables to backup_reader;
alter default privileges for role postgres in schema public grant select on sequences to backup_reader;
