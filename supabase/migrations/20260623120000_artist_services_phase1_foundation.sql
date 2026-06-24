-- Phase 1 Foundation: artist_services schema extensions + bookings.service_id
-- Glamora 2.0 — normalized service catalog (no application code changes)
-- ---------------------------------------------------------------------------
-- Current artist_services (pre-migration):
--   id, artist_id, name, description, duration_minutes, price_min, price_max,
--   is_active, created_at
-- Extensions:
--   sort_order, source, source_key, service_category, updated_at
-- New:
--   bookings.service_id FK, artist_services_migration_log audit table
-- ---------------------------------------------------------------------------

-- ---------------------------------------------------------------------------
-- 1. artist_services — column extensions
-- ---------------------------------------------------------------------------
alter table public.artist_services
  add column if not exists sort_order integer not null default 0,
  add column if not exists source text not null default 'manual',
  add column if not exists source_key text,
  add column if not exists service_category text,
  add column if not exists updated_at timestamptz not null default now();

comment on column public.artist_services.sort_order is
  'Display order within an artist catalog (0-based).';

comment on column public.artist_services.source is
  'Row origin: manual | service_packages | pricing | backfill reconciliation tag.';

comment on column public.artist_services.source_key is
  'Idempotency key for backfill rows; NULL for manual CRUD inserts.';

comment on column public.artist_services.service_category is
  'Optional booking taxonomy aligned with app BOOKING_SERVICE_TYPES.';

comment on column public.artist_services.updated_at is
  'Last mutation timestamp; maintained by artist_services_set_updated_at trigger.';

alter table public.artist_services
  drop constraint if exists artist_services_service_category_check;

alter table public.artist_services
  add constraint artist_services_service_category_check check (
    service_category is null
    or service_category in (
      'bridal',
      'party',
      'evening',
      'editorial',
      'event',
      'photoshoot',
      'other'
    )
  );

alter table public.artist_services
  drop constraint if exists artist_services_source_check;

alter table public.artist_services
  add constraint artist_services_source_check check (
    source in ('manual', 'service_packages', 'pricing')
  );

comment on table public.artist_services is
  'Marketplace service catalog per artist (Glamora 2.0 SoT). profiles.service_packages remains until Phase 4 deprecation.';

-- Idempotent backfill uniqueness (manual rows keep source_key NULL)
create unique index if not exists artist_services_source_uidx
  on public.artist_services (artist_id, source, source_key)
  where source_key is not null;

create index if not exists artist_services_artist_sort_idx
  on public.artist_services (artist_id, sort_order);

create index if not exists artist_services_service_category_idx
  on public.artist_services (service_category)
  where service_category is not null;

-- Reuse core set_updated_at() from 20250513120000_glamora_core.sql
drop trigger if exists artist_services_set_updated_at on public.artist_services;
create trigger artist_services_set_updated_at
  before update on public.artist_services
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 2. bookings.service_id — nullable FK for Phase 2+ booking integration
-- ---------------------------------------------------------------------------
alter table public.bookings
  add column if not exists service_id uuid
    references public.artist_services (id) on delete set null;

comment on column public.bookings.service_id is
  'Selected artist_services row at booking time; nullable until booking flow migration.';

create index if not exists bookings_service_id_idx
  on public.bookings (service_id)
  where service_id is not null;

-- ---------------------------------------------------------------------------
-- 3. Backfill audit log
-- ---------------------------------------------------------------------------
create table if not exists public.artist_services_migration_log (
  id uuid primary key default gen_random_uuid(),
  batch_id text not null,
  artist_id uuid not null references public.users (id) on delete cascade,
  services_inserted integer not null default 0,
  notes jsonb not null default '{}'::jsonb,
  ran_at timestamptz not null default now()
);

comment on table public.artist_services_migration_log is
  'Append-only log for artist_services data migrations (e.g. backfill_v1).';

create index if not exists artist_services_migration_log_batch_idx
  on public.artist_services_migration_log (batch_id);

create index if not exists artist_services_migration_log_artist_idx
  on public.artist_services_migration_log (artist_id);

create unique index if not exists artist_services_migration_log_batch_artist_uidx
  on public.artist_services_migration_log (batch_id, artist_id);
