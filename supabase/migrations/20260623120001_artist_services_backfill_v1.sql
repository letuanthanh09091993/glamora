-- Phase 1 Backfill v1: profiles.service_packages + profiles.pricing → artist_services
-- Idempotent · non-destructive (profiles columns unchanged)
-- Batch id: backfill_v1
-- ---------------------------------------------------------------------------

begin;

-- ---------------------------------------------------------------------------
-- A. Candidates from profiles.service_packages (priority 1)
-- ---------------------------------------------------------------------------
create temp table _artist_services_backfill_candidates on commit drop as
with artists as (
  select
    u.id as artist_id,
    p.service_packages,
    p.pricing
  from public.users u
  inner join public.profiles p on p.user_id = u.id
  where u.role = 'makeup_artist'
),
pkg_rows as (
  select
    a.artist_id,
    (elem.ordinality - 1)::integer as sort_order,
    nullif(btrim(elem.value->>'name'), '') as raw_name,
    nullif(btrim(elem.value->>'price'), '') as raw_price,
    nullif(btrim(elem.value->>'detail'), '') as raw_detail,
    'service_packages'::text as source
  from artists a
  cross join lateral jsonb_array_elements(
    case
      when jsonb_typeof(a.service_packages) = 'array' then a.service_packages
      else '[]'::jsonb
    end
  ) with ordinality as elem(value, ordinality)
  where
    coalesce(btrim(elem.value->>'name'), '') <> ''
    or coalesce(btrim(elem.value->>'price'), '') <> ''
    or coalesce(btrim(elem.value->>'detail'), '') <> ''
),
pkg_priced as (
  select
    artist_id,
    sort_order,
    source,
    coalesce(raw_name, 'Dịch vụ') as name,
    raw_detail as description,
    nullif(regexp_replace(coalesce(raw_price, ''), '[^0-9]', '', 'g'), '')::numeric as price_num,
    'pkg:' || md5(
      coalesce(raw_name, '')
      || '|'
      || coalesce(raw_price, '')
      || '|'
      || coalesce(raw_detail, '')
    ) as source_key
  from pkg_rows
),
-- ---------------------------------------------------------------------------
-- B. Fallback: profiles.pricing when artist has no structured packages
-- ---------------------------------------------------------------------------
pricing_only_artists as (
  select a.artist_id, a.pricing
  from artists a
  where coalesce(btrim(a.pricing), '') <> ''
    and not exists (
      select 1 from pkg_priced pp where pp.artist_id = a.artist_id
    )
),
pricing_segments as (
  select
    po.artist_id,
    (seg.ordinality - 1)::integer as sort_order,
    btrim(seg.segment) as segment_text,
    'pricing'::text as source
  from pricing_only_artists po
  cross join lateral regexp_split_to_table(po.pricing, '\s*·\s*')
    with ordinality as seg(segment, ordinality)
  where btrim(seg.segment) <> ''
),
pricing_parsed as (
  select
    ps.artist_id,
    ps.sort_order,
    ps.source,
    ps.segment_text,
    case
      when ps.segment_text ~ ':' then btrim(split_part(ps.segment_text, ':', 1))
      when ps.segment_text ~ '—' then btrim(split_part(ps.segment_text, '—', 1))
      when ps.segment_text ~ '-' and ps.segment_text ~ '[0-9]' then
        btrim(regexp_replace(ps.segment_text, '\s*[-–]\s*.*$', ''))
      else 'Dịch vụ'
    end as raw_name,
    case
      when ps.segment_text ~ ':' then
        btrim(substring(ps.segment_text from position(':' in ps.segment_text) + 1))
      when ps.segment_text ~ '—' then btrim(split_part(ps.segment_text, '—', 2))
      when ps.segment_text ~ '-' and ps.segment_text ~ '[0-9]' then
        btrim(regexp_replace(ps.segment_text, '^.*?[-–]\s*', ''))
      else ps.segment_text
    end as price_tail
  from pricing_segments ps
),
pricing_priced as (
  select
    artist_id,
    sort_order,
    source,
    case
      when raw_name = 'Dịch vụ' and coalesce(price_tail, '') !~ '[0-9]' then segment_text
      else coalesce(nullif(raw_name, ''), 'Dịch vụ')
    end as name,
    case
      when raw_name = 'Dịch vụ' and coalesce(price_tail, '') !~ '[0-9]' then null
      else nullif(regexp_replace(coalesce(price_tail, ''), '[^0-9]', '', 'g'), '')::numeric
    end as price_num,
    null::text as description,
    'pricing:' || sort_order::text || ':' || md5(segment_text) as source_key
  from pricing_parsed
),
unioned as (
  select
    artist_id,
    sort_order,
    source,
    name,
    description,
    price_num,
    source_key
  from pkg_priced

  union all

  select
    artist_id,
    sort_order,
    source,
    name,
    description,
    price_num,
    source_key
  from pricing_priced
),
final_rows as (
  select
    u.artist_id,
    u.name,
    u.description,
    u.sort_order,
    u.source,
    u.source_key,
    u.price_num as price_min,
    u.price_num as price_max,
    case
      when u.name ~* 'cô dâu|bridal|cưới|wedding' then 120
      when u.name ~* 'tiệc|party|evening|sự kiện|event' then 90
      when u.name ~* 'editorial|photoshoot|chụp' then 90
      when u.name ~* 'trọn gói|full' then 180
      else 60
    end as duration_minutes,
    case
      when u.name ~* 'cô dâu|bridal|cưới|wedding' then 'bridal'
      when u.name ~* 'tiệc' and u.name !~* 'cưới' then 'party'
      when u.name ~* 'tối|evening|gala' then 'evening'
      when u.name ~* 'sự kiện|event' then 'event'
      when u.name ~* 'chụp|photoshoot' then 'photoshoot'
      when u.name ~* 'editorial' then 'editorial'
      else 'other'
    end as service_category
  from unioned u
)
select * from final_rows;

-- ---------------------------------------------------------------------------
-- C. Insert (skip artists that already have backfill rows for this batch)
-- ---------------------------------------------------------------------------
insert into public.artist_services (
  artist_id,
  name,
  description,
  duration_minutes,
  price_min,
  price_max,
  is_active,
  sort_order,
  service_category,
  source,
  source_key
)
select
  c.artist_id,
  c.name,
  c.description,
  c.duration_minutes,
  c.price_min,
  c.price_max,
  true,
  c.sort_order,
  c.service_category,
  c.source,
  c.source_key
from _artist_services_backfill_candidates c
where not exists (
  select 1
  from public.artist_services s
  where s.artist_id = c.artist_id
    and s.source = c.source
    and s.source_key = c.source_key
);

-- ---------------------------------------------------------------------------
-- D. Audit log (per artist with any backfill source rows after this run)
-- ---------------------------------------------------------------------------
insert into public.artist_services_migration_log (batch_id, artist_id, services_inserted, notes)
select
  'backfill_v1',
  s.artist_id,
  count(*)::integer,
  jsonb_build_object(
    'sources', jsonb_agg(distinct s.source),
    'migration', '20260623120001_artist_services_backfill_v1'
  )
from public.artist_services s
where s.source in ('service_packages', 'pricing')
group by s.artist_id
on conflict (batch_id, artist_id) do update set
  services_inserted = excluded.services_inserted,
  notes = excluded.notes,
  ran_at = now();

commit;
