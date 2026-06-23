# Glamora Codebase Analysis Report

Glamora is a Vietnamese-first beauty marketplace connecting **customers**, **makeup artists**, and **models**. It is mid-migration from a localStorage mock prototype to a Supabase-backed production architecture. Core flows (auth, booking, portfolio, admin) are implemented; several surfaces remain placeholder or demo-driven.

---

## 1. Tech Stack

| Layer | Technology |
|-------|------------|
| **Framework** | [Next.js 16](https://nextjs.org) (App Router) |
| **UI** | React 19, TypeScript 5 |
| **Styling** | Tailwind CSS 4, custom CSS variables (`globals.css`, `lib/ui/design-tokens.ts`) |
| **Backend / DB** | [Supabase](https://supabase.com) — PostgreSQL, Auth, Storage, RLS |
| **Session** | `@supabase/ssr` + `middleware.ts` cookie refresh |
| **Fonts** | Geist, Geist Mono, Sora (wordmark) via `next/font` |
| **i18n** | Custom bilingual dictionary in `lib/i18n.ts` (VN/EN) — not `next-intl` |
| **Geocoding** | Google Geocoding API (primary) + Nominatim fallback |
| **Deployment target** | Vercel (metadata base: `https://glamora.io.vn`) |

**Notable absences:** no test framework, no state management library (React Context only), no ORM (direct Supabase client queries), no email/push notification provider wired up.

---

## 2. Folder Structure

```
glamora/
├── app/                    # Next.js App Router — pages & API routes
│   ├── api/                # Route handlers (bookings, admin, portfolio, geocode)
│   ├── auth/               # Login, signup, password reset, verify email
│   ├── dashboard/          # Role-based dashboards (customer, artist, model, admin)
│   ├── artists/            # Public artist directory
│   ├── models/             # Public model directory + demo showcase
│   ├── profile/[username]/ # Legacy public profile pages
│   ├── book/               # Customer → artist booking
│   ├── book-model/         # Artist → model booking
│   ├── account/            # Profile editor
│   ├── spotlight/          # Demo artist showcase
│   └── debug-auth/         # Dev auth diagnostics
│
├── components/             # React UI (~52 files)
│   ├── ui/                 # Design system primitives
│   ├── auth/               # Auth page shells
│   ├── booking/            # Booking forms, calendar, status UI
│   ├── dashboard/          # Dashboard layout & nav
│   ├── admin/              # Admin console components
│   ├── portfolio/          # Portfolio gallery & video preview
│   ├── upload/             # File upload UX
│   ├── home/               # Home page widgets
│   ├── marketplace/        # Directory cards
│   ├── providers/          # AuthProvider, LanguageProvider
│   └── debug/              # Auth debug client
│
├── lib/                    # Business logic (~70 modules)
│   ├── auth/               # Auth client, RBAC, recovery
│   ├── supabase/           # Clients, repositories, session
│   ├── booking/            # Status engine, transitions
│   ├── bookings/           # DB repository, conflict checks
│   ├── availability/       # Slot generation, schedules
│   ├── portfolio/          # Upload, fetch, hooks
│   ├── admin/              # Admin gates, user fetch
│   ├── artist/             # Public discovery
│   ├── notifications/      # Booking notification queue
│   └── i18n.ts             # All UI strings (large monolith)
│
├── supabase/migrations/    # 9 SQL migration files
├── docs/                   # Architecture notes (auth migration)
├── public/                 # Static assets
└── .vscode/                # Debug launch config
```

**Routing conventions:** canonical paths live in `lib/app-routes.ts`. Role → dashboard mapping in `lib/role-meta.ts`. Planned v2 URLs (`/artist/*`, `/customer/*`, `/@username`) are defined but not implemented.

---

## 3. Existing Features

### Public (unauthenticated)

| Feature | Route | Status |
|---------|-------|--------|
| Home page | `/` | Live — featured artists/models, magazine section, role-aware pending widgets |
| Artist directory | `/artists` | Live — district/style filters; falls back to demo artists when DB empty |
| Model directory | `/models` | Live — similar; demo fallback |
| Public profile | `/profile/[username]` | Live — bio, packages, portfolio, book CTA |
| Demo showcases | `/spotlight/[slug]`, `/models/[slug]` | Demo-only static profiles |
| Auth pages | `/auth/login`, `/signup`, `/forgot-password`, `/reset-password`, `/verify-email` | Live via Supabase |

### Customer

- Browse and book verified makeup artists at `/book/[username]`
- Availability slot picker, service type, optional model, address/notes
- Dashboard at `/dashboard/customer` with booking stats
- Booking management at `/dashboard/customer/bookings` — calendar, status actions, post-service review
- Profile editing at `/account`
- Home booking bell + pending request sections

### Makeup Artist

- Public discovery after admin verification (`artist_verification_status`)
- Portfolio upload (`/dashboard/makeup-artist/post`) → Supabase Storage + `artist_portfolios`
- Portfolio gallery with album/style/package filters (`/portfolio`)
- Client booking pipeline (`/bookings`) — accept/decline/complete
- Model bookings (`/model-bookings`) — sessions where artist booked a model
- Book models at `/book-model/[username]`
- Profile: service packages, specialties, HCM districts, studio address, cosmetic brands

### Model

- Public listing when `is_public_profile = true`
- Accept/decline artist booking requests (`/dashboard/model/bookings`)
- Profile fields: measurements, collaboration preferences
- Dashboard overview is mostly placeholder cards

### Admin

- Server-gated console at `/dashboard/admin` (`requireAdminAccess`)
- User management: search, suspend/activate, delete (service role), password reset
- Artist verification queue (pending → verified/rejected)
- Platform booking oversight (last 500 rows)
- Stats API at `/api/admin/stats` (real data)
- Reports page is placeholder

### API Endpoints (implemented)

| Endpoint | Purpose |
|----------|---------|
| `POST /api/bookings/create` | Create booking with conflict check + activity log |
| `PATCH /api/bookings/[id]/status` | Role-based status transitions |
| `GET /api/availability/[artistId]/slots` | Generate day slots from schedules/blocks/bookings |
| `POST /api/portfolio/upload` | Upload media to storage + DB row |
| `POST /api/portfolio/setup-storage` | Create portfolio bucket (service role) |
| `GET /api/geocode/forward`, `/reverse` | Geocoding for account location |
| `GET /api/admin/stats`, `/bookings` | Admin metrics |
| `PATCH /api/admin/users/[id]/status` | Suspend/activate |
| `DELETE /api/admin/users/[id]` | Delete auth user |
| `POST /api/admin/reset-password` | Admin password reset |

**Stub endpoints (501):** `/api/auth/login`, `/api/auth/signup`, `/api/profiles/[username]`

---

## 4. Database Schema

Schema is defined across 9 migrations in `supabase/migrations/`. All tables use Row Level Security (RLS).

### Core Tables

#### `public.users`

1:1 with `auth.users`. Directory identity.

| Column | Type | Notes |
|--------|------|-------|
| `id` | uuid PK | FK → `auth.users` |
| `username` | text | Unique (case-insensitive index) |
| `auth_login_email` | text | Supabase Auth email |
| `phone_number` | text | |
| `role` | text | `customer`, `makeup_artist`, `model`, `artist_looking_model`, `admin` |
| `is_public_profile` | boolean | |
| `contact_email` | text | |
| `account_status` | text | `active` / `suspended` |
| `artist_verification_status` | text | `none`, `pending`, `verified`, `rejected` |
| `artist_verification_note` | text | Admin rejection note |
| `email_verified_at`, `last_login_at` | timestamptz | Synced from `auth.users` |
| `review_count`, `average_rating` | int/numeric | Denormalized from `reviews` |

#### `public.profiles`

Extended profile data (1:1 with `users`).

| Column | Type | Notes |
|--------|------|-------|
| `display_name`, `bio`, `avatar_url` | text | |
| `latitude`, `longitude`, `location` | geo fields | |
| `service_area_district_keys` | jsonb | HCM district keys |
| `studio_address` | text | |
| `specialties` | text[] | Makeup style tags |
| `pricing` | text | Legacy single-line blurb |
| `service_packages` | jsonb | Structured packages (actively used by UI) |
| `cosmetic_brands` | text[] | |
| `rating`, `reviews` | numeric/int | Legacy; seeded 4.9 for new artists |
| `favorite_artist_ids`, `booking_history_ids` | arrays | Legacy client-side patterns |
| `measurements`, `collaboration_preferences` | text | Model fields |
| `portfolio_image_urls`, `portfolio_video_urls` | text[] | Legacy arrays |
| `portfolio_items` | jsonb | Rich portfolio metadata (synced with normalized table) |
| `casting_requests` | jsonb | Unused in UI |

#### `public.bookings`

| Column | Type | Notes |
|--------|------|-------|
| `customer_id`, `artist_id` | uuid FK | Required |
| `model_id` | uuid FK | Optional |
| `start_at`, `end_at` | timestamptz | |
| `notes`, `address`, `contact_phone`, `service_type` | text | |
| `status` | text | v2 + legacy statuses (see below) |
| `customer_rating`, `customer_feedback`, `reviewed_at` | review fields | Legacy inline review on booking row |

**Booking statuses (v2 + legacy coexist):**

`pending`, `awaiting_artist_response`, `confirmed`, `rejected`, `cancelled_by_customer`, `cancelled_by_artist`, `completed`, `refunded`, `service_done`, `awaiting_feedback`, `declined`, `cancelled`

#### `public.artist_portfolios`

Normalized portfolio media rows.

| Column | Type |
|--------|------|
| `user_id`, `url`, `kind` (`image`/`video`) | |
| `album`, `style_tag`, `package_name` | Metadata |
| `sort_order` | int |

### Marketplace Extension Tables (migration `20250518`)

| Table | Purpose | UI Integration |
|-------|---------|----------------|
| `artist_services` | Structured service catalog | **Not used** — app uses `profiles.service_packages` jsonb |
| `reviews` | One review per booking | Partially wired in `booking-storage.ts` |
| `booking_activity` | Audit trail | Written on create/status change |
| `artist_weekly_schedules` | Recurring availability | **Read only** — no UI to configure |
| `artist_availability_blocks` | One-off blocked ranges | **Read only** — no UI to configure |

### Storage

- Bucket `portfolio` — public read, per-user folder write (RLS on `storage.objects`)
- Max 50 MB; JPEG/PNG/WebP/GIF/MP4/MOV/WebM

### Key RPCs & Triggers

| Function | Purpose |
|----------|---------|
| `handle_new_user()` | Creates `users` + `profiles` on signup |
| `resolve_login_email(username)` | Username → auth email lookup |
| `signup_is_username_available()`, `signup_is_phone_available()` | Pre-signup validation |
| `get_my_app_user()` | Self-read for middleware (role, account_status) |
| `booking_has_conflict()` | tstzrange overlap detection |
| `refresh_artist_review_aggregates()` | Sync review stats to `users` |
| `users_block_self_privilege_changes()` | Prevent role/status self-escalation |
| `glamora_sync_auth_user_state()` | Sync email confirmation / last sign-in |

### Entity Relationship (simplified)

```mermaid
erDiagram
    auth_users ||--|| users : "1:1"
    users ||--|| profiles : "1:1"
    users ||--o{ bookings : "customer"
    users ||--o{ bookings : "artist"
    users ||--o{ bookings : "model"
    users ||--o{ artist_portfolios : "owns"
    users ||--o{ artist_services : "offers"
    users ||--o{ artist_weekly_schedules : "availability"
    users ||--o{ artist_availability_blocks : "blocks"
    bookings ||--o| reviews : "1 review"
    bookings ||--o{ booking_activity : "audit log"
```

---

## 5. Authentication Flow

Glamora uses **Supabase Auth** with cookie-based SSR sessions. The app layer maps `auth.users` → `public.users` + `public.profiles` into a unified `UserAccount` type for the UI.

```mermaid
sequenceDiagram
    participant User
    participant Browser
    participant Middleware
    participant SupabaseAuth
    participant Postgres
    participant AuthProvider

    User->>Browser: Sign up / Sign in
    Browser->>SupabaseAuth: signUp / signInWithPassword
    SupabaseAuth-->>Browser: JWT + refresh token (cookies)
    Note over Postgres: Trigger creates users + profiles row
    Browser->>Middleware: Any matched route request
    Middleware->>SupabaseAuth: getUser() — refresh session cookies
    Middleware-->>Browser: Response with updated cookies
    AuthProvider->>SupabaseAuth: getSession() + onAuthStateChange
    AuthProvider->>Postgres: fetchUserAccountById (users + profiles)
    AuthProvider-->>Browser: profile in React Context
```

### Sign Up

1. User submits email, username, password, phone, role via `/auth/signup`
2. `signUpAccount()` → `signUpWithMetadata()` creates Supabase Auth user with metadata
3. DB trigger `handle_new_user()` inserts `public.users` (makeup artists start as `artist_verification_status: pending`) and empty `profiles`
4. Pre-checks via RPCs: `signup_is_username_available`, `signup_is_phone_available`

### Sign In

1. Email + password via `signInWithPassword()` (email is login identity, not username)
2. Hard navigation to `/dashboard` → SSR role router redirects to role dashboard

### Session Management

- `middleware.ts` runs `updateSession()` on `/dashboard/*`, `/account`, `/auth/*`, `/api/*`, `/book/*`, `/book-model/*`
- `AuthProvider` subscribes to `onAuthStateChange`, loads profile on session change
- Sign out clears session + hard-navigates to home

### Authorization Layers

| Layer | Mechanism |
|-------|-----------|
| **RLS** | Postgres policies on all tables |
| **DB triggers** | Block self-service privilege escalation |
| **RBAC** | `lib/permissions.ts` + `lib/auth/rbac.ts` — capability model |
| **Page gates** | `requireAdminAccess()` for admin pages; role checks on booking pages |
| **Admin ops** | Service role key for delete user, password reset |

### Email Verification

- Unverified users blocked from dashboard (except active admins)
- `/auth/verify-email` for resend/check
- Missing pages: `/auth/callback`, `/auth/account-suspended`

---

## 6. Bugs and Technical Debt

### High Priority

| Issue | Impact |
|-------|--------|
| **No availability schedule UI** | `artist_weekly_schedules` is read by slot API but never written from the app — booking slots will be empty for real artists unless manually seeded in SQL |
| **Dual booking status model** | 12 DB statuses (v2 + legacy) with mapping layers in `booking-status.ts` and `booking-engine.ts` — risk of inconsistent UI/API behavior |
| **Triple portfolio storage** | `profiles.portfolio_*` arrays, `profiles.portfolio_items` jsonb, and `artist_portfolios` table all coexist — sync complexity and drift risk |
| **`artist_services` table unused** | Migration created normalized services; UI still uses `profiles.service_packages` jsonb |
| **Extensive production debug logging** | `[AVAILABILITY DEBUG]`, `[BOOKING CONFLICT]`, `[LOGIN RESULT]`, `[DASHBOARD REDIRECT]` throughout API routes and lib code |

### Medium Priority

| Issue | Impact |
|-------|--------|
| **Placeholder API routes return 501** | `/api/auth/login`, `/api/auth/signup`, `/api/profiles/[username]` — confusing for API consumers |
| **Admin overview uses mock data** | `/dashboard/admin` renders `MOCK_ADMIN_OVERVIEW_STATS` while `/api/admin/stats` returns real data |
| **Demo data mixed with production** | Artists/models pages synthesize demo profiles when DB is empty; demo booking paths in `/book/[username]` |
| **Missing route pages** | `/auth/callback`, `/auth/account-suspended`, `/artists/[username]` (profiles use legacy `/profile/[username]`) |
| **Orphaned `AdminConsoleShell`** | Superseded by `AdminDashboardShell`; never imported anywhere |
| **Legacy module names** | `auth-storage.ts` (now Supabase queries), `booking-storage.ts` (client-side DB access), deprecated `browser-client.ts` alias |
| **Stale i18n copy** | Admin strings still reference "localStorage" demo environment |
| **localStorage remnants** | Language preference (`glamora_language_v1`), booking notification receipts (`glamora_booking_notif_receipts_v1`) |
| **No automated tests** | Zero test files; booking transitions and RLS are untested |

### Low Priority / Architectural

| Issue | Impact |
|-------|--------|
| **Monolithic `lib/i18n.ts`** | ~2000 lines; hard to maintain and tree-shake |
| **v1 vs v2 URL plan** | `AppRoutes.v2` defines future paths; current `/dashboard/*` structure is transitional |
| **`artist_looking_model` role** | Has permissions (`canCreateCasting`) but dashboard is placeholder-only |
| **Customer dashboard placeholders** | Favorites, history cards show static copy, not live data |
| **Reviews partially wired** | `reviews` table + `refresh_artist_review_aggregates()` exist; inline `customer_rating` on bookings also used |
| **No notification delivery** | `booking-notifications.ts` queues events but no email/push provider |
| **Public portfolio bucket** | All portfolio media is publicly readable — intentional but worth reviewing for privacy |

---

## 7. Components That Can Be Reused

These are well-structured, actively used, and align with the design system. Extend rather than replace.

### Design System (`components/ui/`)

| Component | Reuse For |
|-----------|-----------|
| `app-button`, `app-input`, `app-card` | All forms and cards |
| `page-shell`, `site-header` | Page layouts |
| `notice`, `empty-state`, `loading-state` | Feedback patterns |
| `language-switcher` | i18n toggle |
| `hcm-district-multi-select` | Location filtering |
| `suggest-tags-field` | Specialties, brands, style tags |
| `role-badge` | Role display |
| `design-tokens.ts` | Consistent Tailwind classes |

### Domain Components

| Component | Reuse For |
|-----------|-----------|
| `auth-shell` | All auth pages |
| `dashboard-shell` + `dashboard-nav` | All role dashboards |
| `booking-form`, `model-booking-form` | Booking flows |
| `booking-calendar`, `booking-list-card`, `booking-list-tabs` | Booking management |
| `booking-status-badge`, `booking-timeline` | Status display |
| `booking-review-form` | Post-service reviews |
| `booking-page-layout` | Public booking pages |
| `upload-zone`, `upload-progress-bar` | Any file upload |
| `portfolio-album-grid`, `portfolio-video-preview` | Portfolio display |
| `artist-marketplace-card` | Directory listings |
| `admin-users-manager` | User CRUD |
| `admin-artist-approvals` | Verification workflow |
| `admin-bookings-manager` | Booking oversight |
| `admin-dashboard-shell` | Admin layout |
| `home-booking-bell`, `home-*-pending-section` | Home notifications |

### Providers & Lib

| Module | Reuse For |
|--------|-----------|
| `AuthProvider` / `useAuth` | Session + profile everywhere |
| `LanguageProvider` | i18n |
| `booking-engine.ts` | Status transition validation |
| `slot-generator.ts` | Availability (once schedules have a UI) |
| `users-repository.ts` | All user/profile DB access |
| `app-routes.ts` | Centralized routing |

---

## 8. Components That Should Be Rebuilt

These are incomplete, duplicated, or carry legacy patterns that will block scaling.

| Component / Module | Why Rebuild |
|--------------------|-------------|
| **`AdminConsoleShell`** | Orphaned duplicate of `AdminDashboardShell`; uses deprecated `user`/`logout` aliases; delete or merge |
| **Admin overview page** (`app/dashboard/admin/page.tsx`) | Uses `MOCK_ADMIN_OVERVIEW_STATS` — wire to `/api/admin/stats` or rebuild as server component |
| **Customer dashboard** (`app/dashboard/customer/page.tsx`) | Placeholder stat cards; rebuild with real favorites/history/upcoming from DB |
| **Model dashboard** (`app/dashboard/model/page.tsx`) | Placeholder capability cards; no backend integration |
| **Artist-looking-model dashboard** | Entire feature is UI shell with no casting backend |
| **Admin reports page** | `AdminPlaceholderSection` only |
| **Demo profile injection** in `artists/page.tsx`, `models/page.tsx` | `buildDemoArtists()` / synthetic `UserAccount` objects mixed into real data — extract to a dedicated demo mode or Storybook |
| **`lib/i18n.ts`** | Split by domain (auth, booking, dashboard, admin) or adopt `next-intl` |
| **`lib/auth-storage.ts`** | Rename to `users-client.ts` or fold into `users-repository.ts`; misleading legacy name |
| **`lib/booking-storage.ts`** | Split: server actions for mutations, thin client hooks for reads; reduce direct Supabase calls from components |
| **`app/account/page.tsx`** | Large monolithic form (~400+ lines); split into role-specific profile sections |
| **`/profile/[username]`** | Legacy URL; rebuild as `/artists/[username]` or `/@username` per `AppRoutes.v2` |
| **Placeholder API routes** | Either implement (`/api/profiles/[username]`) or remove to avoid confusion |
| **Availability management** | New UI needed for `artist_weekly_schedules` and `artist_availability_blocks` — currently the biggest functional gap |
| **Service packages** | Migrate from `profiles.service_packages` jsonb to `artist_services` table for structured pricing/duration |
| **Portfolio sync layer** | Consolidate to `artist_portfolios` as single source of truth; deprecate `profiles.portfolio_*` arrays |
| **Debug utilities** | `portfolio-state-debug.ts`, `admin-access-debug.ts`, `server-cookie-debug.ts`, `debug-auth` page — gate behind `NODE_ENV` or remove for production |

---

## Summary

Glamora has a solid foundation: Next.js App Router, Supabase Auth with RLS, a working booking engine with conflict detection, portfolio uploads, admin user management, and a cohesive UI component library. The main risks are **schema/UI drift** (portfolio, services, reviews stored in multiple places), **missing availability configuration UI** (blocking real bookings), **legacy demo patterns** mixed with production data, and **debug logging** left in hot paths.

The highest-value next steps are:

1. Build artist availability management UI
2. Consolidate data models (portfolio, services, reviews)
3. Wire admin overview to real stats
4. Complete the URL migration from `/profile/*` and `/dashboard/*` to the planned v2 structure

---

*Generated: June 23, 2026*
