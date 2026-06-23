# Glamora 2.0 — Product & Engineering Strategy

**Prepared by:** CTO · Product · Solution Architecture · UX  
**Market:** Vietnam — makeup artist marketplace  
**Domain:** [glamora.io.vn](https://glamora.io.vn)  
**Date:** June 2026

---

## 1. Executive Summary

Glamora has a **working technical foundation** — Next.js 16, Supabase Auth, RLS-backed Postgres, portfolio uploads, admin verification, and a booking engine with conflict detection. Approximately **65 features are complete**, but the product is **not yet market-ready** for real Vietnamese customers booking real artists.

**The core blocker:** artists cannot configure availability in the app, so booking slots are empty unless manually seeded in SQL. Secondary blockers include duplicated data models, missing notifications, placeholder customer/admin surfaces, and URL/UX fragmentation left over from the localStorage prototype migration.

**Glamora 2.0** is not a rewrite. It is a **focused 30-day sprint** to:

1. **Ship artist availability** — the missing link in the marketplace loop  
2. **Consolidate the data model** — one source of truth per domain  
3. **Redesign journeys** around `/artists`, `/book`, and role dashboards customers actually understand  
4. **Harden trust** — reviews, verification, notifications, SEO  
5. **Defer** model marketplace, casting, and payments to Phase 2

**North-star metric (30 days):** verified artist with configured schedule receives and completes a real customer booking end-to-end without admin SQL intervention.

---

## 2. Current State Assessment

### What works today

| Area | Maturity | Evidence |
|------|----------|----------|
| Auth (Supabase) | Production-ready | Signup, login, password reset, session cookies, RLS privilege guards |
| Artist verification | Production-ready | Admin approve/reject; public discovery gated on `verified` |
| Portfolio upload | Production-ready | Storage bucket, image/video, album metadata, gallery |
| Booking engine | Core complete | Create, status transitions, conflict RPC, activity log |
| Slot generator | Backend complete | Reads schedules/blocks/bookings; timezone-aware |
| Admin user ops | Production-ready | Suspend, delete, password reset, booking oversight |
| i18n (VN/EN) | Functional | Monolithic but complete for current screens |
| Design system | Reusable | `app-button`, `app-card`, booking components, dashboard shell |

### What blocks launch

| Gap | Business impact |
|-----|-----------------|
| No availability UI | **Zero bookable slots** for real artists |
| Demo data mixed with production | Confusing discovery; undermines trust |
| Favorites/history fake on customer dashboard | Broken retention loop |
| Notifications queue to missing table | Artists/customers miss booking updates |
| Reviews partially wired | Trust signal not visible on profiles |
| Admin overview uses mock stats | Ops team can't trust dashboard |
| Legacy URLs (`/profile/*`, `/dashboard/*`) | Poor SEO, shareability, mental model |

### Strategic positioning

Glamora 2.0 should **narrow scope** to the Vietnam makeup booking wedge:

- **In scope:** Customer discovers artist → views portfolio → books slot → artist confirms → service → review  
- **Out of scope (Phase 2):** Model marketplace, casting, payments, native apps

The codebase already supports models and casting — **freeze those surfaces** behind feature flags rather than deleting code.

---

## 3. Technical Debt Analysis

### Critical (fix in Sprint 1)

| Debt | Risk | Remediation |
|------|------|-------------|
| Triple portfolio storage (`profiles.portfolio_*`, jsonb, `artist_portfolios`) | Sync bugs, slow queries | `artist_portfolios` = sole write path; deprecate arrays |
| Dual service storage (jsonb vs `artist_services`) | Duration/pricing inconsistent with slots | Migrate to `artist_services`; drive slot duration from service |
| Dual review storage (`bookings.*` + `reviews` table) | Upsert uses wrong columns (`body` vs `review_text`) | Fix upsert; read aggregates from `users.average_rating` |
| `notification_events` referenced but not migrated | Silent notification failures | Add migration + Edge Function worker |
| 12 booking statuses (v2 + legacy) | UI/API drift | Normalize to 7 v2 statuses; map legacy on read only |
| Production `console.log` debug | Noise, PII leakage | Strip or gate behind `DEBUG_GLAMORA` |
| No automated tests | Regression on booking/auth | Vitest for `booking-engine`, `slot-generator`, RLS smoke |

### High (fix in Sprint 2–3)

| Debt | Remediation |
|------|-------------|
| `lib/i18n.ts` ~2000 lines | Split by domain; consider `next-intl` |
| `lib/booking-storage.ts` client-side DB writes | Server Actions for mutations |
| `auth-storage.ts` misleading name | Rename → `users-client.ts` |
| Orphaned `AdminConsoleShell` | Delete |
| 501 API stubs (`/api/auth/*`, `/api/profiles/*`) | Implement or remove |
| localStorage notification receipts | Move to `notification_events` + read state in DB |
| Monolithic `/account` page | Split by role sections |

### Acceptable (defer)

- Model role dashboards (placeholder OK with banner)  
- Casting / `artist_looking_model`  
- Payment types in `payment-status.ts`  
- v2 URL constants already in `AppRoutes.v2`

---

## 4. Database Refactor Plan

### Principles

1. **One write path per concept** — no dual jsonb + normalized tables  
2. **Additive migrations only** — no downtime drops in production  
3. **Backfill scripts** — idempotent SQL for existing rows  
4. **RLS stays simple** — avoid `users` subqueries inside `users` policies

### Phase A — Consolidation (Week 1)

```sql
-- Migration: 20250601000000_glamora_v2_consolidation.sql

-- 1. Fix reviews upsert contract (app already expects these columns)
--    Ensure reviews.review_text exists; drop any erroneous columns if added manually

-- 2. notification_events outbox
CREATE TABLE IF NOT EXISTS public.notification_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  event_type text NOT NULL,
  channel text NOT NULL DEFAULT 'in_app',
  payload jsonb NOT NULL DEFAULT '{}',
  read_at timestamptz,
  delivered_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 3. customer_favorites (normalize from profiles.favorite_artist_ids array)
CREATE TABLE IF NOT EXISTS public.customer_favorites (
  customer_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  artist_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (customer_id, artist_id)
);

-- 4. bookings: add service_id FK (nullable during backfill)
ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS service_id uuid REFERENCES public.artist_services(id) ON DELETE SET NULL;
```

### Phase B — Backfill (Week 1–2)

| Source | Target | Script |
|--------|--------|--------|
| `profiles.service_packages` jsonb | `artist_services` rows | One row per package; `duration_minutes` default 60 |
| `profiles.favorite_artist_ids` | `customer_favorites` | INSERT … ON CONFLICT DO NOTHING |
| `profiles.portfolio_*` | `artist_portfolios` | Already partially synced; final dedupe pass |
| `bookings.customer_rating` | `reviews` | One-time INSERT for completed bookings with rating |

### Phase C — Deprecation (Week 3–4)

| Column / table | Action |
|----------------|--------|
| `profiles.portfolio_image_urls`, `portfolio_video_urls`, `portfolio_items` | Stop writes; read fallback 90 days |
| `profiles.service_packages` | Read-only mirror; writes to `artist_services` only |
| `profiles.rating`, `profiles.reviews` | Display `users.average_rating`, `users.review_count` |
| `profiles.favorite_artist_ids` | Read fallback; writes to `customer_favorites` |
| `profiles.booking_history_ids` | Drop (bookings table is source of truth) |
| Legacy booking statuses | DB CHECK unchanged; app writes v2 only |

### Phase D — Indexes for SEO/discovery (Week 2)

```sql
CREATE INDEX IF NOT EXISTS profiles_discovery_idx
  ON public.profiles (user_id)
  WHERE EXISTS (
    SELECT 1 FROM public.users u
    WHERE u.id = user_id AND u.role = 'makeup_artist'
      AND u.artist_verification_status = 'verified'
      AND u.is_public_profile = true
  );
-- Plus GIN on profiles.specialties, profiles.service_area_district_keys
```

### Target schema (v2 logical model)

```
auth.users ──1:1── users ──1:1── profiles
users ──1:N── artist_services
users ──1:N── artist_weekly_schedules
users ──1:N── artist_availability_blocks
users ──1:N── artist_portfolios
users ──1:N── bookings (customer | artist | model)
bookings ──0:1── reviews
bookings ──1:N── booking_activity
users ──N:M── customer_favorites
users ──1:N── notification_events
```

---

## 5. UX/UI Redesign Strategy

### Design north star

> **"Book a verified makeup artist in HCMC as easily as booking a restaurant table."**

### Brand & visual system (retain + refine)

- Keep rose/pink beauty palette (`--glamora-rose`, canvas tokens)  
- Standardize on **Sora wordmark + Geist body**  
- Mobile-first: 44px touch targets (already partially applied)  
- Vietnamese primary; English toggle preserved

### Information architecture (v2 URLs)

| v1 (legacy) | v2 (canonical) | Redirect |
|-------------|----------------|----------|
| `/profile/[username]` | `/artists/[username]` | 301 permanent |
| `/dashboard/customer/*` | `/customer/*` | 302 during transition |
| `/dashboard/makeup-artist/*` | `/artist/*` | 302 |
| `/dashboard/admin/*` | `/admin/*` | 302 |
| `/book/[username]` | `/artists/[username]/book` | 301 |

### Component strategy

| Keep & extend | Rebuild | Remove |
|---------------|---------|--------|
| `booking-form`, `booking-calendar` | Customer dashboard | `AdminConsoleShell` |
| `dashboard-shell`, `auth-shell` | Admin overview (wire real API) | Demo artist injection on `/artists` |
| `artist-marketplace-card` | Artist availability wizard | Mock stat cards |
| `portfolio-album-grid` | `/account` → split flows | Debug pages from prod |

### Key UX patterns to introduce

1. **Sticky book CTA** on artist profile (mobile bottom bar)  
2. **3-step booking stepper** — Service → Time → Details (reuse `booking-form-progress`)  
3. **Empty states with action** — "No slots? Artist hasn't set hours" vs blank calendar  
4. **Trust strip** on profile — verified badge, rating, review count, brands  
5. **Progressive onboarding** for artists — profile → portfolio → availability → go live

### Accessibility & locale

- All form errors in VN first  
- Date/time always labeled "Giờ Việt Nam (UTC+7)"  
- District names from `hcm-districts.ts` — never free-text for service area

---

## 6. Artist Availability System Design

### Problem

`artist_weekly_schedules` and `artist_availability_blocks` exist in DB. `slot-generator.ts` reads them. **No UI writes them.** Result: empty slot API.

### Solution architecture

```
┌─────────────────┐     ┌──────────────────────┐     ┌─────────────────┐
│ Artist UI       │────▶│ API / Server Action  │────▶│ Postgres        │
│ /artist/hours   │     │ upsert schedules     │     │ weekly_schedules│
│ /artist/time-off│     │ upsert blocks        │     │ availability_   │
└─────────────────┘     └──────────────────────┘     │ blocks          │
         │                        │                   └────────┬────────┘
         │                        │                            │
         ▼                        ▼                            ▼
┌─────────────────┐     ┌──────────────────────┐     ┌─────────────────┐
│ Customer book   │────▶│ GET /api/availability│────▶│ slot-generator  │
│ flow            │     │ /[artistId]/slots    │     │ + conflict RPC  │
└─────────────────┘     └──────────────────────┘     └─────────────────┘
```

### Weekly schedule UI (`/artist/availability`)

**Default template on artist verification:** Mon–Sat 09:00–18:00, Sun off (editable).

| Field | Type | Validation |
|-------|------|------------|
| Weekday | 0–6 toggle grid | At least 1 active day |
| Start / end time | `time` pickers | `start < end` |
| Break (optional) | v2.1 — skip in 2.0 | — |
| Slot interval | Fixed 30 min | `DEFAULT_SLOT_INTERVAL_MINUTES` |
| Buffer between bookings | 0 min default | v2.1 |

**Actions:**
- `POST /api/artist/availability/schedules` — replace-all for artist (transaction)  
- `GET /api/artist/availability/schedules` — owner read

### Time-off UI (`/artist/availability/blocks`)

- Date range picker + optional reason  
- `POST /api/artist/availability/blocks`  
- List upcoming blocks with delete

### Service-linked duration

When customer picks a service from `artist_services`:

```
slot_duration = artist_services.duration_minutes
```

Slot API already accepts `duration_minutes` query param — wire it from selected service.

### Onboarding gate

Artist cannot appear in discovery until:

1. `artist_verification_status = verified` (admin)  
2. ≥ 3 portfolio items  
3. ≥ 1 active `artist_services` row  
4. ≥ 1 active weekly schedule window

Enforce in `lib/artist/public-artists.ts` discovery query.

### Edge cases

| Case | Behavior |
|------|----------|
| Booking spans DST (VN has none) | N/A |
| Same-day booking | Exclude past slots (already in generator) |
| Artist changes schedule with pending bookings | Existing bookings honored; new slots only |
| Conflict | `booking_has_conflict` RPC — show "slot taken" |

---

## 7. Booking System Enhancement

### Status model (v2 canonical)

| Status | Actor transition | Customer sees |
|--------|------------------|---------------|
| `pending` | Customer creates | "Đang chờ xác nhận" |
| `awaiting_artist_response` | System (optional) | Same |
| `confirmed` | Artist accepts | "Đã xác nhận" |
| `service_done` | Artist marks done | "Hoàn thành dịch vụ" |
| `awaiting_feedback` | Auto from service_done | "Đánh giá" CTA |
| `completed` | Customer reviews | Done |
| `cancelled_by_customer` | Customer cancels | Cancelled |
| `cancelled_by_artist` | Artist declines/cancels | Cancelled |
| `rejected` | Artist rejects | Declined |

**Legacy statuses:** map to v2 on read in `booking-status.ts`; stop writing legacy values in 2.0.

### Booking flow enhancements

1. **Service selection first** — pulls from `artist_services`; sets duration + price display  
2. **Optimistic slot hold (v2.1)** — skip for 30-day; rely on conflict RPC at submit  
3. **Confirmation page** — summary before submit  
4. **Artist SLA** — show "Phản hồi trong 24h" on pending state  
5. **Reminder notifications** — 24h and 2h before `start_at` via Edge Function cron

### API changes

| Endpoint | Change |
|----------|--------|
| `POST /api/bookings/create` | Require `service_id`; validate against artist catalog |
| `PATCH /api/bookings/[id]/status` | v2 statuses only; emit `notification_events` |
| New `GET /api/bookings/[id]` | Single booking detail for share/deep link |

### Notifications

```
booking.created      → artist (in_app + email)
booking.confirmed    → customer
booking.cancelled    → both parties
booking.reminder     → both parties (cron)
booking.completed    → artist (review submitted)
```

**Delivery:** Supabase Edge Function + Resend (email) + in-app bell reading `notification_events`.

---

## 8. Customer Journey Redesign

### Current journey (friction points)

```
Home → /artists → /profile/[user] → /book/[user] → dashboard/bookings → review
         ↑ demo cards          ↑ legacy URL    ↑ empty slots?
```

### Glamora 2.0 journey

```
Discover → Evaluate → Book → Track → Review → Rebook
```

### Stage-by-stage

| Stage | Screen | Goal | 2.0 change |
|-------|--------|------|------------|
| **Discover** | `/`, `/artists` | Find artist by district/style | Remove demo synthesis; empty state "Coming to your area" |
| **Evaluate** | `/artists/[username]` | Trust + portfolio + pricing | SEO page; reviews list; verified badge; sticky Book CTA |
| **Book** | `/artists/[username]/book` | Pick service + slot + pay later | 3-step stepper; service-driven duration; slot empty state |
| **Track** | `/customer/bookings` | Status + calendar | Real-time via notification bell (DB-backed) |
| **Review** | Inline on booking | 1–5 stars + text | Fix `reviews` upsert; show on artist profile |
| **Rebook** | `/customer/favorites` | One-tap rebook | Implement `customer_favorites` table + UI |

### Customer dashboard (`/customer`)

Replace placeholder cards:

| Card | Data source |
|------|-------------|
| Upcoming booking | Next `confirmed` booking |
| Favorites count | `customer_favorites` COUNT |
| Completed sessions | `bookings` WHERE `completed` |

### Mobile journey priority

70%+ Vietnam traffic is mobile. Priority screens:

1. Artist profile  
2. Booking stepper  
3. Booking status  
4. Notification bell

---

## 9. Artist Journey Redesign

### Current journey

```
Signup (pending) → admin verify → upload portfolio → ??? no hours ??? → hope for bookings
```

### Glamora 2.0 onboarding funnel

```
┌──────────┐   ┌──────────┐   ┌──────────┐   ┌──────────┐   ┌──────────┐
│ Sign up  │──▶│ Profile  │──▶│ Portfolio│──▶│ Services │──▶│ Hours    │
│ artist   │   │ + verify │   │ ≥3 items │   │ ≥1 pkg   │   │ schedule │
└──────────┘   └──────────┘   └──────────┘   └──────────┘   └────┬─────┘
                                                                    │
                                                                    ▼
                                                              ┌──────────┐
                                                              │ LIVE in  │
                                                              │ discovery│
                                                              └──────────┘
```

### Artist hub (`/artist`)

| Section | Route | Purpose |
|---------|-------|---------|
| Overview | `/artist` | Today's bookings, pending requests, rating |
| Bookings | `/artist/bookings` | Pipeline (migrate from dashboard) |
| Portfolio | `/artist/portfolio` | Gallery + link to upload |
| Services | `/artist/services` | CRUD `artist_services` |
| Availability | `/artist/availability` | Weekly hours + time off |
| Profile | `/artist/profile` | Public-facing fields |
| Settings | `/artist/settings` | Account, notifications |

### Artist booking inbox

- Push/in-app on `booking.created`  
- One-tap Accept / Decline with optional message (v2.1)  
- Calendar sync export (ICS) — Phase 2

### Verification UX

| State | Artist sees |
|-------|-------------|
| `pending` | "Hồ sơ đang được duyệt" — checklist of completion |
| `verified` | "Bạn đã live" + share profile link |
| `rejected` | Admin note + resubmit CTA |

### De-scope for 2.0

- Model bookings (`/book-model`) — hide nav link; keep code  
- Model-bookings tab — artist-only power feature, not in onboarding

---

## 10. Admin Dashboard Redesign

### Current state

- Real APIs for users, artists, bookings, stats  
- Overview page uses **mock data**  
- Reports is placeholder

### 2.0 admin (`/admin`)

| Module | Priority | Data source |
|--------|----------|-------------|
| **Overview** | P0 | Wire `GET /api/admin/stats` — users, artists, bookings, pending verifications, 30d active |
| **Verifications** | P0 | Existing queue + SLA column (days pending) |
| **Users** | P0 | Existing manager |
| **Bookings** | P1 | Existing + filter by status/date |
| **Reviews** | P1 | Flagged reviews (v2.1 moderation) |
| **Reports** | P2 | Export CSV; charts in Phase 2 |

### Overview KPIs

```
┌─────────────┬─────────────┬─────────────┬─────────────┐
│ Total users │ Artists     │ Bookings    │ Pending     │
│             │ verified    │ (30d)       │ verifications│
└─────────────┴─────────────┴─────────────┴─────────────┘
┌─────────────────────────────────────────────────────────┐
│ Booking funnel: created → confirmed → completed (30d)   │
└─────────────────────────────────────────────────────────┘
```

### Ops workflows

1. **Artist verification** — &lt; 48h SLA; email artist on approve/reject  
2. **Suspended user** — redirect to `/auth/account-suspended` (build page)  
3. **Booking dispute** — manual status override (existing admin RLS)

### Remove

- Mock stats module  
- `AdminConsoleShell` duplicate  
- "localStorage demo" copy in i18n admin strings

---

## 11. SEO Strategy

### Target keywords (VN)

- "thuê makeup artist [quận]"  
- "trang điểm cô dâu TP.HCM"  
- "makeup artist uy tín"  
- "đặt lịch makeup online"

### Technical SEO

| Item | Action |
|------|--------|
| Canonical URLs | `/artists/[username]` with `metadataBase` |
| Redirects | 301 `/profile/*` → `/artists/*` |
| `sitemap.xml` | Dynamic: home, `/artists`, each verified artist |
| `robots.txt` | Disallow `/dashboard`, `/admin`, `/api`, `/debug-auth` |
| Structured data | `LocalBusiness` + `AggregateRating` on artist profiles |
| Open Graph | Artist avatar, display name, rating on share |
| Performance | `next/image` for portfolio; LCP &lt; 2.5s |

### Content SEO

| Page | Content strategy |
|------|------------------|
| `/artists` | Indexable filter URLs: `/artists?district=quan-1&style=bridal` |
| `/artists/[username]` | Unique bio, services, district coverage — no thin pages |
| `/` | Beauty magazine section → blog at `/magazine/[slug]` (Phase 2) |
| Landing pages | `/artists/hcm/bridal`, `/artists/hcm/event` (Phase 2) |

### Local SEO (Vietnam)

- `hreflang` vi + en  
- District names in Vietnamese with slug keys from `hcm-districts.ts`  
- Schema `areaServed` per artist service area

### De-index

- `/spotlight/*` demo pages — `noindex`  
- `/models/*` — `noindex` until Phase 2 launch

---

## 12. Security Review

### Strengths (keep)

| Control | Implementation |
|---------|----------------|
| RLS on all public tables | Migrations + policies |
| Privilege escalation block | `users_block_self_privilege_changes` trigger |
| Service role server-only | Admin delete/reset in route handlers |
| Session refresh middleware | `@supabase/ssr` on protected paths |
| Signup validation RPCs | Username/phone availability |
| Artist portfolio write guard | Role = `makeup_artist` on insert |

### Gaps to close in 2.0

| Risk | Severity | Mitigation |
|------|----------|------------|
| Missing `/auth/callback` | Medium | Implement; validate `code` server-side |
| Suspended users → login loop | Low | Build `/auth/account-suspended` |
| Public portfolio bucket | Medium | Accept for 2.0; add signed URLs in 2.1 for private drafts |
| Debug logging with user IDs | Medium | Remove from prod builds |
| No rate limiting on APIs | Medium | Vercel middleware or Upstash rate limit on `/api/bookings/create` |
| `notification_events` insert without RLS | High | RLS: user reads own rows only |
| Geocode API key exposure | Low | Server-only env var (already server route) |
| CSRF on mutations | Low | SameSite cookies + Server Actions |
| No audit log for admin actions | Medium | Extend `booking_activity` pattern → `admin_activity` table |

### Security checklist before launch

- [ ] RLS policies tested per role (customer, artist, admin, anon)  
- [ ] Service role key not in client bundle  
- [ ] Email verification enforced for booking creation  
- [ ] Admin cannot suspend self  
- [ ] Booking create validates `customer_id = auth.uid()`  
- [ ] Portfolio upload path enforces `auth.uid()` folder prefix  
- [ ] Dependency audit (`npm audit`)  
- [ ] Remove `/debug-auth` from production or gate by admin

---

## 13. Migration Plan

### Data migration (zero downtime)

| Week | Task |
|------|------|
| 1 | Deploy `notification_events`, `customer_favorites`, `bookings.service_id` migrations |
| 1 | Backfill `artist_services` from jsonb packages |
| 1 | Seed default weekly schedules for verified artists without rows |
| 2 | Backfill `customer_favorites` from array column |
| 2 | Fix reviews upsert + backfill from `bookings.customer_rating` |
| 3 | Stop writing deprecated portfolio columns |
| 4 | Verify counts: portfolios, services, schedules per artist |

### URL migration

```typescript
// next.config.ts redirects (add in Week 2)
{ source: '/profile/:username', destination: '/artists/:username', permanent: true }
{ source: '/book/:username', destination: '/artists/:username/book', permanent: true }
{ source: '/dashboard/customer/:path*', destination: '/customer/:path*', permanent: false }
{ source: '/dashboard/makeup-artist/:path*', destination: '/artist/:path*', permanent: false }
{ source: '/dashboard/admin/:path*', destination: '/admin/:path*', permanent: false }
```

### Feature flags

```typescript
// lib/feature-flags.ts
export const FLAGS = {
  MODEL_MARKETPLACE: false,
  CASTING: false,
  PAYMENTS: false,
  DEMO_ARTISTS: false, // off in production
} as const;
```

### Rollback strategy

- Migrations are additive — rollback = disable new routes via flag  
- Keep `/dashboard/*` routes working until Week 4 redirect verification  
- Database backfills are idempotent (`ON CONFLICT DO NOTHING`)

### Environment promotion

| Env | Purpose |
|-----|---------|
| Local | Supabase local or dev project |
| Staging | `staging.glamora.io.vn` — full migration dry run |
| Production | glamora.io.vn — deploy after staging sign-off |

---

## 14. GitHub Branch Strategy

### Branch model (trunk-based lite)

```
main ─────────────────────────────────────────▶ production
  │
  ├── develop ────────────────────────────────▶ staging
  │     │
  │     ├── feat/availability-ui
  │     ├── feat/customer-favorites
  │     ├── feat/db-v2-migrations
  │     ├── feat/artist-profile-seo
  │     └── fix/reviews-upsert
  │
  └── hotfix/* ───────────────────────────────▶ main (cherry-pick to develop)
```

### Branch naming

| Prefix | Use |
|--------|-----|
| `feat/` | New feature |
| `fix/` | Bug fix |
| `refactor/` | Non-functional restructure |
| `chore/` | Tooling, deps |
| `docs/` | Documentation only |
| `migration/` | SQL migrations only |

### PR rules

- **1 PR = 1 concern** — max ~400 lines changed  
- Required: lint pass, manual test checklist in PR body  
- SQL migrations: separate PR, reviewed before app PR that depends on it  
- No direct commits to `main`

### Release tags

```
v2.0.0-alpha.1  — availability UI internal
v2.0.0-beta.1   — staging full journey
v2.0.0          — production launch
```

### Protected branches

| Branch | Rules |
|--------|-------|
| `main` | PR required, no force push |
| `develop` | PR required |
| `migration/*` | CTO + DBA review |

---

## 15. Cursor Implementation Plan

### How to use Cursor for Glamora 2.0

1. **Pin context files** in every session:
   - `Claude Project/GLAMORA_2.0.md` (this doc)
   - `Claude Project/DATABASE_SCHEMA.md`
   - `Claude Project/CURRENT_FEATURES.md`
   - `lib/app-routes.ts`

2. **One agent task per PR** — paste section + acceptance criteria

3. **Use rules** (`.cursor/rules/glamora.md`):

```markdown
- Minimize scope; match existing Tailwind tokens in design-tokens.ts
- All user strings via lib/i18n.ts (add VN + EN keys)
- Mutations via Server Actions or app/api route handlers
- Never use service role in client components
- Booking status writes use v2 enum only
- New routes go in AppRoutes + next.config redirects for legacy
```

### Suggested Cursor task sequence

| # | Task prompt summary | Output |
|---|---------------------|--------|
| 1 | Add migration `notification_events` + RLS | SQL file |
| 2 | Build `/artist/availability` weekly schedule UI | Page + API |
| 3 | Build time-off blocks UI | Page + API |
| 4 | Migrate service packages → `artist_services` CRUD | Page + backfill script |
| 5 | Fix `reviews` upsert + display on profile | lib + component |
| 6 | Wire admin overview to `/api/admin/stats` | Page refactor |
| 7 | Implement `customer_favorites` + `/customer/favorites` | Full stack |
| 8 | Create `/artists/[username]` with SEO metadata | Page + redirect |
| 9 | Add `/auth/callback` + `/auth/account-suspended` | Auth pages |
| 10 | Remove demo artist synthesis; feature flag | artists/page.tsx |
| 11 | Strip debug console.log from API routes | Chore PR |
| 12 | Vitest for booking-engine + slot-generator | Test files |

### Agent guardrails

- Do not refactor `lib/i18n.ts` structure in feature PRs  
- Do not delete model/casting code — feature-flag only  
- Run `npm run build` before marking task complete  
- SQL migrations never auto-run in CI without manual review (per existing migration comments)

---

## 16. 30-Day Roadmap

### Week 1 — Unblock the marketplace (Days 1–7)

| Day | Engineering | Product/UX |
|-----|-------------|------------|
| 1–2 | DB migration: `notification_events`, `customer_favorites`, fix reviews column contract | Finalize availability wireframes |
| 3–4 | **Artist availability UI** — weekly schedule CRUD | Onboarding checklist design |
| 5 | Time-off blocks UI | Artist onboarding copy (VN) |
| 6 | Seed default schedules for existing verified artists | Remove demo mode spec |
| 7 | QA: slot API returns slots for test artist | Stakeholder demo: book a slot |

**Exit criteria:** Test artist has bookable slots visible in `BookingForm`.

### Week 2 — Trust & discovery (Days 8–14)

| Day | Engineering | Product/UX |
|-----|-------------|------------|
| 8–9 | `artist_services` CRUD + booking uses `service_id` | Service picker in booking stepper |
| 10–11 | `/artists/[username]` + SEO metadata + 301 redirects | Profile trust strip |
| 12 | Reviews display on profile; fix upsert | Review card design |
| 13 | `customer_favorites` implementation | Favorites page UX |
| 14 | Notification in-app bell → DB (`notification_events`) | Notification copy |

**Exit criteria:** Customer can favorite, book by service, see reviews on profile.

### Week 3 — Journeys & admin (Days 15–21)

| Day | Engineering | Product/UX |
|-----|-------------|------------|
| 15–16 | `/customer/*` routes + dashboard rebuild | Customer dashboard real data |
| 17–18 | `/artist/*` route migration + onboarding wizard | Artist hub IA |
| 19 | Admin overview wired to real stats | Admin KPI layout |
| 20 | `/auth/callback`, `/auth/account-suspended` | Auth edge-case copy |
| 21 | Email notifications via Resend Edge Function | Transactional email templates (VN) |

**Exit criteria:** Full role journeys on v2 URLs; admin sees real metrics.

### Week 4 — Harden & launch (Days 22–30)

| Day | Engineering | Product/UX |
|-----|-------------|------------|
| 22–23 | Vitest: booking-engine, slot-generator | QA test scripts |
| 24 | Rate limiting on booking create | Load test plan |
| 25 | sitemap.xml + robots.txt + structured data | SEO validation |
| 26 | Strip debug logs; gate `/debug-auth` | Copy audit (VN) |
| 27 | Staging deploy + migration dry run | UAT with 3 real artists |
| 28 | Fix UAT issues | — |
| 29 | Production deploy `v2.0.0` | Soft launch comms |
| 30 | Monitor bookings, verifications, errors | Retro + Phase 2 backlog |

### Phase 2 backlog (post-30 days)

- Payments (deposit / full pay) — MoMo, VNPay, Stripe  
- Model marketplace relaunch  
- Casting for `artist_looking_model`  
- Magazine / content SEO hub  
- Native mobile (Expo + same Supabase)  
- Signed URLs for private portfolio drafts  
- ICS calendar export for artists  
- SMS reminders (Zalo OA / SMS gateway)

---

## Success Metrics (30-day)

| Metric | Target |
|--------|--------|
| Verified artists with active schedule | ≥ 10 |
| Bookings created (real) | ≥ 25 |
| Booking completion rate | ≥ 60% of confirmed |
| Artist verification SLA | &lt; 48 hours median |
| Profile pages indexed (GSC) | ≥ 50 |
| P0 bugs in production | 0 open &gt; 24h |

---

## Decision Log

| Decision | Rationale |
|----------|-----------|
| No rewrite — evolve v1 codebase | 65+ working features; Supabase RLS investment preserved |
| Availability before payments | Can't monetize what can't be booked |
| Freeze model/casting | Focus Vietnam makeup customer wedge |
| `artist_services` over jsonb | Drives duration, pricing, SEO service pages |
| Trunk-based with `develop` | Small team; fast iteration |
| Vietnamese-first UX | Primary market; English toggle retained |

---

*This document synthesizes: AUDIT_REPORT.md, CURRENT_FEATURES.md, DATABASE_SCHEMA.md, FOLDER_STRUCTURE.md, and architecture-auth-supabase.md.*
