-- Phase 1 Foundation — ROLLBACK
-- Run in reverse order (B before A). Review row counts before executing.
-- ---------------------------------------------------------------------------

-- ===========================================================================
-- B. Rollback backfill data only (safe · profiles untouched)
-- ===========================================================================
-- Use when backfill results need to be discarded but schema extensions stay.

begin;

delete from public.artist_services_migration_log
where batch_id = 'backfill_v1';

delete from public.artist_services
where source in ('service_packages', 'pricing');

commit;

-- Verify:
-- select count(*) from public.artist_services;
-- select count(*) from public.artist_services_migration_log where batch_id = 'backfill_v1';


-- ===========================================================================
-- A. Rollback full Phase 1 schema (destructive · run only if no production dependency)
-- ===========================================================================
-- Prerequisites:
--   • All bookings.service_id are NULL, OR you accept losing FK references
--   • No manual artist_services rows you need to keep (or export first)

begin;

-- 1. bookings.service_id
drop index if exists public.bookings_service_id_idx;

alter table public.bookings
  drop column if exists service_id;

-- 2. migration log
drop index if exists public.artist_services_migration_log_batch_artist_uidx;
drop index if exists public.artist_services_migration_log_artist_idx;
drop index if exists public.artist_services_migration_log_batch_idx;
drop table if exists public.artist_services_migration_log;

-- 3. artist_services extensions
drop trigger if exists artist_services_set_updated_at on public.artist_services;

drop index if exists public.artist_services_service_category_idx;
drop index if exists public.artist_services_artist_sort_idx;
drop index if exists public.artist_services_source_uidx;

alter table public.artist_services
  drop constraint if exists artist_services_source_check;

alter table public.artist_services
  drop constraint if exists artist_services_service_category_check;

alter table public.artist_services
  drop column if exists updated_at,
  drop column if exists service_category,
  drop column if exists source_key,
  drop column if exists source,
  drop column if exists sort_order;

comment on table public.artist_services is
  'Marketplace service catalog per artist; does not replace profiles.service_packages jsonb';

commit;

-- Verify:
-- select column_name from information_schema.columns
--   where table_schema = 'public' and table_name = 'artist_services'
--   order by ordinal_position;
-- select column_name from information_schema.columns
--   where table_schema = 'public' and table_name = 'bookings' and column_name = 'service_id';
