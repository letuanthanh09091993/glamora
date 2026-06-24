-- Phase 1 Foundation — VALIDATION (read-only)
-- Run after foundation migration, after backfill, and after any re-run.
-- ---------------------------------------------------------------------------

-- ---------------------------------------------------------------------------
-- 0. Schema audit — artist_services columns
-- ---------------------------------------------------------------------------
select
  column_name,
  data_type,
  is_nullable,
  column_default
from information_schema.columns
where table_schema = 'public'
  and table_name = 'artist_services'
order by ordinal_position;

-- Expected new columns: sort_order, source, source_key, service_category, updated_at

-- ---------------------------------------------------------------------------
-- 1. bookings.service_id present
-- ---------------------------------------------------------------------------
select
  column_name,
  data_type,
  is_nullable
from information_schema.columns
where table_schema = 'public'
  and table_name = 'bookings'
  and column_name = 'service_id';

-- ---------------------------------------------------------------------------
-- 2. Pre/post inventory — makeup artists with legacy profile service data
-- ---------------------------------------------------------------------------
select
  count(*) filter (
    where exists (
      select 1
      from jsonb_array_elements(
        case
          when jsonb_typeof(p.service_packages) = 'array' then p.service_packages
          else '[]'::jsonb
        end
      ) elem
      where coalesce(btrim(elem->>'name'), '') <> ''
        or coalesce(btrim(elem->>'price'), '') <> ''
        or coalesce(btrim(elem->>'detail'), '') <> ''
    )
  ) as artists_with_jsonb_packages,
  count(*) filter (where coalesce(btrim(p.pricing), '') <> '') as artists_with_pricing_text,
  count(*) as total_makeup_artists
from public.users u
inner join public.profiles p on p.user_id = u.id
where u.role = 'makeup_artist';

-- ---------------------------------------------------------------------------
-- 3. Total migrated services
-- ---------------------------------------------------------------------------
select
  count(*) as total_services,
  count(distinct artist_id) as artists_with_services
from public.artist_services
where source in ('service_packages', 'pricing');

-- ---------------------------------------------------------------------------
-- 4. Services per artist
-- ---------------------------------------------------------------------------
select
  u.username,
  u.id as artist_id,
  count(s.id) filter (where s.is_active) as active_services,
  count(s.id) as total_services
from public.users u
left join public.artist_services s on s.artist_id = u.id
where u.role = 'makeup_artist'
group by u.id, u.username
order by total_services desc, u.username;

-- ---------------------------------------------------------------------------
-- 5. Missing artists — had profile data but zero backfill rows
-- ---------------------------------------------------------------------------
select
  u.id,
  u.username,
  p.pricing,
  p.service_packages
from public.users u
inner join public.profiles p on p.user_id = u.id
where u.role = 'makeup_artist'
  and not exists (
    select 1
    from public.artist_services s
    where s.artist_id = u.id
      and s.source in ('service_packages', 'pricing')
  )
  and (
    coalesce(btrim(p.pricing), '') <> ''
    or exists (
      select 1
      from jsonb_array_elements(
        case
          when jsonb_typeof(p.service_packages) = 'array' then p.service_packages
          else '[]'::jsonb
        end
      ) elem
      where coalesce(btrim(elem->>'name'), '') <> ''
        or coalesce(btrim(elem->>'price'), '') <> ''
        or coalesce(btrim(elem->>'detail'), '') <> ''
    )
  )
order by u.username;

-- ---------------------------------------------------------------------------
-- 6. Invalid prices — segment likely had digits but price_min is null
-- ---------------------------------------------------------------------------
select
  s.id,
  s.artist_id,
  u.username,
  s.name,
  s.price_min,
  s.price_max,
  s.source,
  s.source_key
from public.artist_services s
inner join public.users u on u.id = s.artist_id
where s.source in ('service_packages', 'pricing')
  and s.price_min is null
  and s.name !~* 'liên hệ|contact|báo giá|quote|tư vấn';

-- ---------------------------------------------------------------------------
-- 7. Duplicate active service names per artist
-- ---------------------------------------------------------------------------
select
  s.artist_id,
  u.username,
  lower(btrim(s.name)) as normalized_name,
  count(*) as duplicate_count
from public.artist_services s
inner join public.users u on u.id = s.artist_id
where s.is_active
group by s.artist_id, u.username, lower(btrim(s.name))
having count(*) > 1
order by duplicate_count desc;

-- ---------------------------------------------------------------------------
-- 8. Duration distribution (sanity check)
-- ---------------------------------------------------------------------------
select
  duration_minutes,
  count(*) as row_count
from public.artist_services
where source in ('service_packages', 'pricing')
group by duration_minutes
order by row_count desc;

-- ---------------------------------------------------------------------------
-- 9. Source breakdown
-- ---------------------------------------------------------------------------
select
  source,
  count(*) as rows,
  count(distinct artist_id) as artists
from public.artist_services
where source in ('service_packages', 'pricing')
group by source
order by source;

-- ---------------------------------------------------------------------------
-- 10. Migration log
-- ---------------------------------------------------------------------------
select
  batch_id,
  count(*) as artist_log_rows,
  sum(services_inserted) as total_logged_services,
  min(ran_at) as first_run,
  max(ran_at) as last_run
from public.artist_services_migration_log
where batch_id = 'backfill_v1'
group by batch_id;

-- ---------------------------------------------------------------------------
-- 11. Example spot-check — replace username
-- ---------------------------------------------------------------------------
-- select
--   s.name,
--   s.price_min,
--   s.price_max,
--   s.duration_minutes,
--   s.service_category,
--   s.source,
--   s.sort_order
-- from public.artist_services s
-- inner join public.users u on u.id = s.artist_id
-- where u.username = 'your_artist_username'
-- order by s.sort_order;

-- Expected for pricing "Cô Dâu: 1.000.000 đ · Tiệc: 700.000 đ":
--   Cô Dâu | 1000000 | 120 | bridal
--   Tiệc   | 700000  | 90  | party

-- ---------------------------------------------------------------------------
-- 12. bookings.service_id — should be all null post Phase 1
-- ---------------------------------------------------------------------------
select
  count(*) filter (where service_id is not null) as bookings_with_service_id,
  count(*) as total_bookings
from public.bookings;

-- ---------------------------------------------------------------------------
-- 13. Idempotency — re-run backfill should not increase row count
-- ---------------------------------------------------------------------------
-- Run backfill migration twice; this count should be unchanged:
-- select count(*) from public.artist_services where source in ('service_packages', 'pricing');
