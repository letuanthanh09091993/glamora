# Glamora — Supabase Database Schema

Derived from `supabase/migrations/` (9 migration files, applied in timestamp order).

**Database:** PostgreSQL (Supabase)  
**Schemas:** `public` (application data), `auth` (Supabase Auth), `storage` (file buckets)

---

## Overview

| Schema | Tables / Objects | Purpose |
|--------|------------------|---------|
| `auth` | `users` | Supabase Auth identity (passwords, JWT, email) |
| `public` | 10 tables | Application directory, bookings, portfolio, availability |
| `storage` | `buckets`, `objects` | Portfolio media files (`portfolio` bucket) |

All `public` tables have **Row Level Security (RLS)** enabled.

---

## 1. Tables

### `auth.users` (Supabase managed)

Not defined in Glamora migrations; created by Supabase Auth. Glamora links via FK.

| Relationship | Target |
|--------------|--------|
| 1:1 | `public.users.id` → `auth.users.id` ON DELETE CASCADE |

**Triggers on `auth.users`:**
- `AFTER INSERT` → `public.handle_new_user()` — creates `public.users` + `public.profiles`
- `AFTER UPDATE` → `public.glamora_sync_auth_user_state()` — syncs email verification, last sign-in, auth email

---

### `public.users`

Application directory; one row per authenticated user.

| Column | Data Type | Nullable | Default | Notes |
|--------|-----------|----------|---------|-------|
| `id` | `uuid` | NO | — | **PK**, FK → `auth.users(id)` ON DELETE CASCADE |
| `username` | `text` | NO | — | Unique case-insensitive (`users_username_lower_idx`) |
| `auth_login_email` | `text` | NO | — | **UNIQUE** — Supabase Auth email |
| `phone_number` | `text` | NO | `''` | |
| `role` | `text` | NO | — | CHECK: `customer`, `makeup_artist`, `model`, `artist_looking_model`, `admin` |
| `is_public_profile` | `boolean` | NO | `true` | |
| `contact_email` | `text` | YES | — | Optional contact / recovery email |
| `account_status` | `text` | NO | `'active'` | CHECK: `active`, `suspended` |
| `artist_verification_status` | `text` | NO | `'none'` | CHECK: `none`, `pending`, `verified`, `rejected` |
| `artist_verification_note` | `text` | YES | — | Admin rejection note |
| `email_verified_at` | `timestamptz` | YES | — | Synced from `auth.users.email_confirmed_at` |
| `last_login_at` | `timestamptz` | YES | — | Synced from `auth.users.last_sign_in_at` |
| `review_count` | `integer` | NO | `0` | Denormalized from `reviews` |
| `average_rating` | `numeric(3,2)` | NO | `0` | Denormalized from `reviews` |
| `created_at` | `timestamptz` | NO | `now()` | |
| `updated_at` | `timestamptz` | NO | `now()` | Auto-updated via trigger |

**Primary Key:** `id`

**Foreign Keys:**

| Column | References | On Delete |
|--------|------------|-----------|
| `id` | `auth.users(id)` | CASCADE |

**Indexes:**
- `users_username_lower_idx` — UNIQUE on `lower(username)`
- `users_role_public_idx` — partial on `(role, is_public_profile)` WHERE `is_public_profile = true`
- `users_account_status_idx` — on `account_status`
- `users_artist_verification_idx` — partial on `artist_verification_status` WHERE `role = 'makeup_artist'`

---

### `public.profiles`

Extended profile data; 1:1 with `users`.

| Column | Data Type | Nullable | Default | Notes |
|--------|-----------|----------|---------|-------|
| `user_id` | `uuid` | NO | — | **PK**, FK → `public.users(id)` ON DELETE CASCADE |
| `display_name` | `text` | YES | — | |
| `bio` | `text` | YES | — | |
| `avatar_url` | `text` | YES | — | |
| `latitude` | `double precision` | YES | — | |
| `longitude` | `double precision` | YES | — | |
| `location` | `text` | YES | — | Human-readable location |
| `service_area_district_keys` | `jsonb` | NO | `'[]'` | HCM district keys |
| `studio_address` | `text` | YES | — | |
| `specialties` | `text[]` | NO | `'{}'` | Makeup style tags |
| `pricing` | `text` | YES | — | Legacy single-line pricing |
| `service_packages` | `jsonb` | NO | `'[]'` | Structured service offerings |
| `cosmetic_brands` | `text[]` | NO | `'{}'` | |
| `rating` | `numeric` | YES | — | Legacy; seeded `4.9` for new artists |
| `reviews` | `integer` | NO | `0` | Legacy review count on profile |
| `favorite_artist_ids` | `uuid[]` | NO | `'{}'` | |
| `booking_history_ids` | `text[]` | NO | `'{}'` | Legacy |
| `measurements` | `text` | YES | — | Model field |
| `collaboration_preferences` | `text` | YES | — | Model field |
| `portfolio_image_urls` | `text[]` | NO | `'{}'` | Legacy; synced with portfolio editor |
| `portfolio_video_urls` | `text[]` | NO | `'{}'` | Legacy |
| `portfolio_items` | `jsonb` | NO | `'[]'` | Rich portfolio metadata |
| `casting_requests` | `jsonb` | NO | `'[]'` | |
| `updated_at` | `timestamptz` | NO | `now()` | Auto-updated via trigger |

**Primary Key:** `user_id`

**Foreign Keys:**

| Column | References | On Delete |
|--------|------------|-----------|
| `user_id` | `public.users(id)` | CASCADE |

---

### `public.bookings`

Makeup and model booking sessions.

| Column | Data Type | Nullable | Default | Notes |
|--------|-----------|----------|---------|-------|
| `id` | `uuid` | NO | `gen_random_uuid()` | **PK** |
| `customer_id` | `uuid` | NO | — | FK → `public.users(id)` |
| `artist_id` | `uuid` | NO | — | FK → `public.users(id)` |
| `model_id` | `uuid` | YES | — | FK → `public.users(id)`, optional |
| `start_at` | `timestamptz` | NO | — | Session start |
| `end_at` | `timestamptz` | NO | — | Session end |
| `notes` | `text` | NO | `''` | |
| `address` | `text` | YES | — | |
| `contact_phone` | `text` | YES | — | |
| `service_type` | `text` | YES | — | |
| `status` | `text` | NO | — | See status enum below |
| `created_at` | `timestamptz` | NO | `now()` | |
| `customer_rating` | `smallint` | YES | — | Legacy inline review |
| `customer_feedback` | `text` | YES | — | Legacy inline review |
| `reviewed_at` | `timestamptz` | YES | — | Legacy inline review |

**Primary Key:** `id`

**Foreign Keys:**

| Column | References | On Delete |
|--------|------------|-----------|
| `customer_id` | `public.users(id)` | RESTRICT |
| `artist_id` | `public.users(id)` | RESTRICT |
| `model_id` | `public.users(id)` | SET NULL |

**`status` CHECK constraint** (`bookings_status_check`):

| v2 statuses | Legacy statuses |
|-------------|-----------------|
| `pending` | `service_done` |
| `awaiting_artist_response` | `awaiting_feedback` |
| `confirmed` | `declined` |
| `rejected` | `cancelled` |
| `cancelled_by_customer` | |
| `cancelled_by_artist` | |
| `completed` | |
| `refunded` | |

**Indexes:**
- `bookings_customer_idx` — on `customer_id`
- `bookings_artist_idx` — on `artist_id`
- `bookings_model_idx` — on `model_id`

---

### `public.artist_portfolios`

Normalized portfolio media rows for makeup artists.

| Column | Data Type | Nullable | Default | Notes |
|--------|-----------|----------|---------|-------|
| `id` | `uuid` | NO | `gen_random_uuid()` | **PK** |
| `user_id` | `uuid` | NO | — | FK → `public.users(id)` |
| `url` | `text` | NO | — | Storage or external URL |
| `kind` | `text` | NO | — | CHECK: `image`, `video` |
| `album` | `text` | YES | — | Collection name |
| `style_tag` | `text` | YES | — | Style / look tag |
| `package_name` | `text` | YES | — | Linked service package |
| `sort_order` | `integer` | NO | `0` | Display order |
| `created_at` | `timestamptz` | NO | `now()` | |

**Primary Key:** `id`

**Foreign Keys:**

| Column | References | On Delete |
|--------|------------|-----------|
| `user_id` | `public.users(id)` | CASCADE |

**Unique Constraints:**
- `artist_portfolios_user_url` — UNIQUE (`user_id`, `url`)

**Indexes:**
- `artist_portfolios_user_sort_idx` — on `(user_id, sort_order)`

---

### `public.artist_services`

Structured service catalog per artist (parallel to `profiles.service_packages` jsonb).

| Column | Data Type | Nullable | Default | Notes |
|--------|-----------|----------|---------|-------|
| `id` | `uuid` | NO | `gen_random_uuid()` | **PK** |
| `artist_id` | `uuid` | NO | — | FK → `public.users(id)` |
| `name` | `text` | NO | — | |
| `description` | `text` | YES | — | |
| `duration_minutes` | `integer` | NO | — | CHECK: `> 0` |
| `price_min` | `numeric` | YES | — | |
| `price_max` | `numeric` | YES | — | |
| `is_active` | `boolean` | NO | `true` | |
| `created_at` | `timestamptz` | NO | `now()` | |

**Primary Key:** `id`

**Foreign Keys:**

| Column | References | On Delete |
|--------|------------|-----------|
| `artist_id` | `public.users(id)` | CASCADE |

**Check Constraints:**
- `artist_services_price_range` — `price_min IS NULL OR price_max IS NULL OR price_min <= price_max`

**Indexes:**
- `artist_services_artist_id_idx` — on `artist_id`
- `artist_services_is_active_idx` — partial on `is_active` WHERE `is_active = true`

---

### `public.reviews`

Customer reviews tied to completed bookings (one per booking).

| Column | Data Type | Nullable | Default | Notes |
|--------|-----------|----------|---------|-------|
| `id` | `uuid` | NO | `gen_random_uuid()` | **PK** |
| `booking_id` | `uuid` | NO | — | FK → `public.bookings(id)`, **UNIQUE** |
| `artist_id` | `uuid` | NO | — | FK → `public.users(id)` |
| `customer_id` | `uuid` | NO | — | FK → `public.users(id)` |
| `rating` | `integer` | NO | — | CHECK: BETWEEN 1 AND 5 |
| `review_text` | `text` | YES | — | |
| `created_at` | `timestamptz` | NO | `now()` | |

**Primary Key:** `id`

**Foreign Keys:**

| Column | References | On Delete |
|--------|------------|-----------|
| `booking_id` | `public.bookings(id)` | CASCADE |
| `artist_id` | `public.users(id)` | CASCADE |
| `customer_id` | `public.users(id)` | CASCADE |

**Unique Constraints:**
- `reviews_booking_id_uidx` — UNIQUE on `booking_id` (max one review per booking)

**Indexes:**
- `reviews_artist_id_idx`, `reviews_customer_id_idx`, `reviews_booking_id_idx`

---

### `public.booking_activity`

Append-only audit log for booking lifecycle events.

| Column | Data Type | Nullable | Default | Notes |
|--------|-----------|----------|---------|-------|
| `id` | `uuid` | NO | `gen_random_uuid()` | **PK** |
| `booking_id` | `uuid` | NO | — | FK → `public.bookings(id)` |
| `actor_user_id` | `uuid` | YES | — | FK → `public.users(id)`, nullable |
| `activity_type` | `text` | NO | — | e.g. `created`, `status_changed` |
| `metadata` | `jsonb` | NO | `'{}'` | Event context |
| `created_at` | `timestamptz` | NO | `now()` | |

**Primary Key:** `id`

**Foreign Keys:**

| Column | References | On Delete |
|--------|------------|-----------|
| `booking_id` | `public.bookings(id)` | CASCADE |
| `actor_user_id` | `public.users(id)` | SET NULL |

**Indexes:**
- `booking_activity_booking_id_idx` — on `booking_id`
- `booking_activity_actor_user_id_idx` — partial on `actor_user_id` WHERE NOT NULL
- `booking_activity_activity_type_idx` — on `activity_type`

---

### `public.artist_weekly_schedules`

Recurring weekly availability windows.

| Column | Data Type | Nullable | Default | Notes |
|--------|-----------|----------|---------|-------|
| `id` | `uuid` | NO | `gen_random_uuid()` | **PK** |
| `artist_id` | `uuid` | NO | — | FK → `public.users(id)` |
| `weekday` | `integer` | NO | — | CHECK: 0–6 (0=Sunday … 6=Saturday) |
| `start_time` | `time` | NO | — | Local time (Asia/Ho_Chi_Minh in app) |
| `end_time` | `time` | NO | — | |
| `is_active` | `boolean` | NO | `true` | |
| `created_at` | `timestamptz` | NO | `now()` | |

**Primary Key:** `id`

**Foreign Keys:**

| Column | References | On Delete |
|--------|------------|-----------|
| `artist_id` | `public.users(id)` | CASCADE |

**Check Constraints:**
- `artist_weekly_schedules_time_range` — `start_time < end_time`

**Indexes:**
- `artist_weekly_schedules_artist_id_idx`
- `artist_weekly_schedules_weekday_idx`
- `artist_weekly_schedules_artist_weekday_idx` — partial on `(artist_id, weekday)` WHERE `is_active = true`

---

### `public.artist_availability_blocks`

One-off blocked time ranges (vacation, personal time).

| Column | Data Type | Nullable | Default | Notes |
|--------|-----------|----------|---------|-------|
| `id` | `uuid` | NO | `gen_random_uuid()` | **PK** |
| `artist_id` | `uuid` | NO | — | FK → `public.users(id)` |
| `start_at` | `timestamptz` | NO | — | |
| `end_at` | `timestamptz` | NO | — | |
| `reason` | `text` | YES | — | |
| `created_at` | `timestamptz` | NO | `now()` | |

**Primary Key:** `id`

**Foreign Keys:**

| Column | References | On Delete |
|--------|------------|-----------|
| `artist_id` | `public.users(id)` | CASCADE |

**Check Constraints:**
- `artist_availability_blocks_range` — `start_at < end_at`

**Indexes:**
- `artist_availability_blocks_artist_id_idx`
- `artist_availability_blocks_start_at_idx`
- `artist_availability_blocks_end_at_idx`
- `artist_availability_blocks_artist_range_idx` — on `(artist_id, start_at, end_at)`

---

### `storage.buckets` / `storage.objects`

Portfolio media storage (migration `20250519120000`, RLS fix `20250520120000`).

**Bucket:** `portfolio`

| Setting | Value |
|---------|-------|
| `public` | `true` |
| `file_size_limit` | 52,428,800 bytes (50 MB) |
| `allowed_mime_types` | `image/jpeg`, `image/png`, `image/webp`, `image/gif`, `video/mp4`, `video/quicktime`, `video/webm` |

**Object path pattern:** `{auth.uid()}/{uuid}.{ext}`

`storage.objects` rows reference `bucket_id = 'portfolio'`. RLS restricts insert/update/delete to the authenticated user's folder.

---

## 2. Primary Keys Summary

| Table | Primary Key |
|-------|-------------|
| `auth.users` | `id` |
| `public.users` | `id` |
| `public.profiles` | `user_id` |
| `public.bookings` | `id` |
| `public.artist_portfolios` | `id` |
| `public.artist_services` | `id` |
| `public.reviews` | `id` |
| `public.booking_activity` | `id` |
| `public.artist_weekly_schedules` | `id` |
| `public.artist_availability_blocks` | `id` |

---

## 3. Foreign Keys Summary

| From Table | Column | To Table | To Column | ON DELETE |
|------------|--------|----------|-----------|-----------|
| `public.users` | `id` | `auth.users` | `id` | CASCADE |
| `public.profiles` | `user_id` | `public.users` | `id` | CASCADE |
| `public.bookings` | `customer_id` | `public.users` | `id` | RESTRICT |
| `public.bookings` | `artist_id` | `public.users` | `id` | RESTRICT |
| `public.bookings` | `model_id` | `public.users` | `id` | SET NULL |
| `public.artist_portfolios` | `user_id` | `public.users` | `id` | CASCADE |
| `public.artist_services` | `artist_id` | `public.users` | `id` | CASCADE |
| `public.reviews` | `booking_id` | `public.bookings` | `id` | CASCADE |
| `public.reviews` | `artist_id` | `public.users` | `id` | CASCADE |
| `public.reviews` | `customer_id` | `public.users` | `id` | CASCADE |
| `public.booking_activity` | `booking_id` | `public.bookings` | `id` | CASCADE |
| `public.booking_activity` | `actor_user_id` | `public.users` | `id` | SET NULL |
| `public.artist_weekly_schedules` | `artist_id` | `public.users` | `id` | CASCADE |
| `public.artist_availability_blocks` | `artist_id` | `public.users` | `id` | CASCADE |

---

## 4. Relationships

### Identity & Profile

```
auth.users (1) ────── (1) public.users (1) ────── (1) public.profiles
```

- Every Supabase Auth user gets exactly one `public.users` row (via `handle_new_user` trigger).
- Every `public.users` row has exactly one `public.profiles` row.

### User → Owned Resources

```
public.users (1) ────── (N) public.artist_portfolios
public.users (1) ────── (N) public.artist_services      [as artist_id]
public.users (1) ────── (N) public.artist_weekly_schedules
public.users (1) ────── (N) public.artist_availability_blocks
```

### Bookings (multi-role)

```
public.users (1) ────── (N) public.bookings   [as customer_id]
public.users (1) ────── (N) public.bookings   [as artist_id]
public.users (1) ────── (N) public.bookings   [as model_id, optional]
```

A single booking connects up to three users: customer, artist, and optionally a model.

### Reviews & Activity

```
public.bookings (1) ────── (0..1) public.reviews        [UNIQUE booking_id]
public.bookings (1) ────── (N) public.booking_activity

public.reviews (N) ────── (1) public.users   [artist_id]
public.reviews (N) ────── (1) public.users   [customer_id]

public.booking_activity (N) ────── (0..1) public.users   [actor_user_id]
```

### Storage

```
public.users (1) ────── (N) storage.objects   [folder = user id in portfolio bucket]
public.artist_portfolios.url ── references ── storage.objects or external URL
```

### Cardinality Reference

| Parent | Child | Cardinality | Join Column |
|--------|-------|-------------|-------------|
| `auth.users` | `public.users` | 1:1 | `id` |
| `public.users` | `public.profiles` | 1:1 | `user_id` |
| `public.users` | `public.bookings` | 1:N | `customer_id` / `artist_id` / `model_id` |
| `public.users` | `public.artist_portfolios` | 1:N | `user_id` |
| `public.users` | `public.artist_services` | 1:N | `artist_id` |
| `public.users` | `public.artist_weekly_schedules` | 1:N | `artist_id` |
| `public.users` | `public.artist_availability_blocks` | 1:N | `artist_id` |
| `public.bookings` | `public.reviews` | 1:0..1 | `booking_id` |
| `public.bookings` | `public.booking_activity` | 1:N | `booking_id` |

---

## 5. Database Functions (RPCs)

| Function | Purpose | Granted To |
|----------|---------|------------|
| `resolve_login_email(text)` | Username → `auth_login_email` | `anon`, `authenticated` |
| `signup_is_username_available(text)` | Pre-signup username check | `anon`, `authenticated` |
| `signup_is_phone_available(text, uuid?)` | Pre-signup phone check | `anon`, `authenticated` |
| `get_my_app_user()` | Returns `{id, role, account_status}` for current user | `authenticated` |
| `booking_has_conflict(uuid, timestamptz, timestamptz, uuid?)` | Overlap detection for slot locking | `authenticated` |
| `refresh_artist_review_aggregates(uuid)` | Sync `review_count` / `average_rating` on `users` | `authenticated` |
| `handle_new_user()` | Trigger: bootstrap directory on signup | (trigger) |
| `glamora_sync_auth_user_state()` | Trigger: sync auth metadata | (trigger) |
| `users_block_self_privilege_changes()` | Trigger: prevent privilege escalation | (trigger) |
| `set_updated_at()` | Trigger: maintain `updated_at` | (trigger) |

**Extensions:** `pgcrypto`, `btree_gist` (for `tstzrange` overlap in conflict detection)

---

## 6. Migration History

| Migration | Description |
|-----------|-------------|
| `20250513120000_glamora_core.sql` | Core tables, RLS, `handle_new_user`, `resolve_login_email` |
| `20250513120001_booking_counterparty_users.sql` | RLS: booking participants can read counterparty usernames |
| `20250514120002_signup_availability_rpcs.sql` | Signup username/phone availability RPCs |
| `20250515120000_auth_admin_security.sql` | Account status, artist verification, auth sync trigger, privilege guard |
| `20250516120000_handle_new_user_transactional.sql` | Idempotent transactional signup bootstrap |
| `20250517120000_get_my_app_user.sql` | `get_my_app_user()` RPC for middleware |
| `20250518120000_marketplace_booking_engine.sql` | Services, reviews, activity, availability, conflict RPC |
| `20250519120000_portfolio_storage_bucket.sql` | `portfolio` storage bucket + RLS |
| `20250520120000_portfolio_rls_fix.sql` | Storage RLS fix, artist portfolio write policies |

---

## 7. Entity Relationship Diagram (Mermaid)

```mermaid
erDiagram
    AUTH_USERS {
        uuid id PK
        text email
        timestamptz email_confirmed_at
        timestamptz last_sign_in_at
    }

    USERS {
        uuid id PK,FK
        text username UK
        text auth_login_email UK
        text phone_number
        text role
        boolean is_public_profile
        text contact_email
        text account_status
        text artist_verification_status
        text artist_verification_note
        timestamptz email_verified_at
        timestamptz last_login_at
        integer review_count
        numeric average_rating
        timestamptz created_at
        timestamptz updated_at
    }

    PROFILES {
        uuid user_id PK,FK
        text display_name
        text bio
        text avatar_url
        double_precision latitude
        double_precision longitude
        text location
        jsonb service_area_district_keys
        text studio_address
        text_array specialties
        text pricing
        jsonb service_packages
        text_array cosmetic_brands
        numeric rating
        integer reviews
        uuid_array favorite_artist_ids
        text_array booking_history_ids
        text measurements
        text collaboration_preferences
        text_array portfolio_image_urls
        text_array portfolio_video_urls
        jsonb portfolio_items
        jsonb casting_requests
        timestamptz updated_at
    }

    BOOKINGS {
        uuid id PK
        uuid customer_id FK
        uuid artist_id FK
        uuid model_id FK
        timestamptz start_at
        timestamptz end_at
        text notes
        text address
        text contact_phone
        text service_type
        text status
        timestamptz created_at
        smallint customer_rating
        text customer_feedback
        timestamptz reviewed_at
    }

    ARTIST_PORTFOLIOS {
        uuid id PK
        uuid user_id FK
        text url
        text kind
        text album
        text style_tag
        text package_name
        integer sort_order
        timestamptz created_at
    }

    ARTIST_SERVICES {
        uuid id PK
        uuid artist_id FK
        text name
        text description
        integer duration_minutes
        numeric price_min
        numeric price_max
        boolean is_active
        timestamptz created_at
    }

    REVIEWS {
        uuid id PK
        uuid booking_id FK,UK
        uuid artist_id FK
        uuid customer_id FK
        integer rating
        text review_text
        timestamptz created_at
    }

    BOOKING_ACTIVITY {
        uuid id PK
        uuid booking_id FK
        uuid actor_user_id FK
        text activity_type
        jsonb metadata
        timestamptz created_at
    }

    ARTIST_WEEKLY_SCHEDULES {
        uuid id PK
        uuid artist_id FK
        integer weekday
        time start_time
        time end_time
        boolean is_active
        timestamptz created_at
    }

    ARTIST_AVAILABILITY_BLOCKS {
        uuid id PK
        uuid artist_id FK
        timestamptz start_at
        timestamptz end_at
        text reason
        timestamptz created_at
    }

    STORAGE_OBJECTS {
        uuid id PK
        text bucket_id
        text name
        uuid owner
    }

    %% Relationships
    AUTH_USERS ||--|| USERS : "id"
    USERS ||--|| PROFILES : "user_id"
    USERS ||--o{ BOOKINGS : "customer_id"
    USERS ||--o{ BOOKINGS : "artist_id"
    USERS ||--o{ BOOKINGS : "model_id"
    USERS ||--o{ ARTIST_PORTFOLIOS : "user_id"
    USERS ||--o{ ARTIST_SERVICES : "artist_id"
    USERS ||--o{ ARTIST_WEEKLY_SCHEDULES : "artist_id"
    USERS ||--o{ ARTIST_AVAILABILITY_BLOCKS : "artist_id"
    BOOKINGS ||--o| REVIEWS : "booking_id"
    BOOKINGS ||--o{ BOOKING_ACTIVITY : "booking_id"
    USERS ||--o{ REVIEWS : "artist_id"
    USERS ||--o{ REVIEWS : "customer_id"
    USERS ||--o{ BOOKING_ACTIVITY : "actor_user_id"
    USERS ||--o{ STORAGE_OBJECTS : "owner_folder"
```

### Simplified Domain View

```mermaid
erDiagram
    AUTH_USERS ||--|| USERS : authenticates
    USERS ||--|| PROFILES : extends
    USERS ||--o{ BOOKINGS : participates
    USERS ||--o{ ARTIST_PORTFOLIOS : owns
    USERS ||--o{ ARTIST_SERVICES : offers
    USERS ||--o{ ARTIST_WEEKLY_SCHEDULES : schedules
    USERS ||--o{ ARTIST_AVAILABILITY_BLOCKS : blocks
    BOOKINGS ||--o| REVIEWS : receives
    BOOKINGS ||--o{ BOOKING_ACTIVITY : logs
```

---

## 8. Notes for Application Developers

1. **`public.users.id` = `auth.users.id`** — always use the Auth UUID as the application user id.
2. **Portfolio data is duplicated** — `profiles.portfolio_*` jsonb/arrays and `artist_portfolios` table; prefer `artist_portfolios` for new features.
3. **Service data is duplicated** — `profiles.service_packages` jsonb vs `artist_services` table; UI currently uses jsonb only.
4. **Reviews are duplicated** — `bookings.customer_rating` / `customer_feedback` (legacy) vs `reviews` table (normalized).
5. **Availability tables have no admin UI** — `artist_weekly_schedules` must be seeded for booking slots to appear.
6. **RLS is enforced** — client queries use the anon key + user JWT; admin delete/reset uses service role on the server.

---

*Generated: June 23, 2026 · Source: `supabase/migrations/*.sql`*
