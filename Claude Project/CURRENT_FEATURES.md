# Glamora — Current Features

Inventory of existing product features as of the current codebase. Each item includes an **implementation status** and primary code locations.

### Status legend

| Status | Meaning |
|--------|---------|
| ✅ **Complete** | End-to-end working with Supabase backend |
| 🟡 **Partial** | Implemented but incomplete, mocked, or has known gaps |
| 📋 **UI only** | Screen or component exists; no real backend integration |
| 🔴 **Missing** | Planned or referenced but not built |

---

## 1. Authentication

| Feature | Status | Details |
|---------|--------|---------|
| Email + password sign up | ✅ Complete | `/auth/signup` → Supabase Auth + `handle_new_user` trigger creates `users` + `profiles` |
| Role selection at signup | ✅ Complete | Customer, makeup artist, model (`SIGNUP_ROLES` in `lib/role-meta.ts`) |
| Username availability check | ✅ Complete | RPC `signup_is_username_available` via `lib/supabase/users-repository.ts` |
| Phone availability check | ✅ Complete | RPC `signup_is_phone_available` at signup and profile update |
| Email + password login | ✅ Complete | `/auth/login` → `signInWithPassword` (`lib/auth/auth-client.ts`) |
| Session persistence (cookies) | ✅ Complete | `@supabase/ssr` + `middleware.ts` → `updateSession` |
| Auth state in React | ✅ Complete | `AuthProvider` — session, profile, signIn/signUp/signOut |
| Sign out | ✅ Complete | Clears Supabase session + hard navigation |
| Password reset (forgot email) | ✅ Complete | `/auth/forgot-password` → `requestPasswordResetEmail` |
| Password reset (set new password) | ✅ Complete | `/auth/reset-password` → `updatePasswordAfterRecovery` |
| Email verification gate | 🟡 Partial | `/auth/verify-email` resend/check; unverified users blocked from dashboard (admins exempt) |
| Email verification resend | ✅ Complete | `resendSignupVerificationEmail` in `lib/auth/client-actions.ts` |
| Auth callback page | 🔴 Missing | Route constant exists (`/auth/callback`); no page — email links may 404 |
| Account suspended page | 🔴 Missing | Route constant exists (`/auth/account-suspended`); suspended users redirect to login instead |
| Username-based login | 🔴 Missing | RPC `resolve_login_email` exists in DB; UI uses email only |
| REST auth API | 🔴 Missing | `/api/auth/login`, `/api/auth/signup` return 501 placeholders |
| Role-based dashboard redirect | ✅ Complete | `/dashboard` SSR router by `public.users.role` |
| Suspended account enforcement | 🟡 Partial | DB `account_status`; dashboard blocks inactive users but no dedicated suspended UX |
| Privilege escalation guard | ✅ Complete | DB trigger `users_block_self_privilege_changes` |
| Auth error i18n mapping | ✅ Complete | `lib/supabase/auth-errors.ts` |
| Debug auth page | ✅ Complete | `/debug-auth` — dev diagnostics |
| Bilingual auth UI | ✅ Complete | VN/EN via `lib/i18n.ts` |

---

## 2. Customer Features

| Feature | Status | Details |
|---------|--------|---------|
| Home page | ✅ Complete | `/` — hero, featured artists/models, magazine, role widgets |
| Artist directory | ✅ Complete | `/artists` — search, HCM district + style filters, pagination |
| Model directory | ✅ Complete | `/models` — search and filters |
| Public artist profile | ✅ Complete | `/profile/[username]` — bio, packages, portfolio, book CTA |
| Demo artist showcase | ✅ Complete | `/spotlight/[slug]` — static demo profiles |
| Book makeup artist | ✅ Complete | `/book/[username]` — slot picker, service type, optional model |
| Customer dashboard | 🟡 Partial | `/dashboard/customer` — booking panel + stats; favorites/history cards are static copy |
| Customer bookings list | ✅ Complete | `/dashboard/customer/bookings` — calendar, tabs, status actions |
| Post-booking review | ✅ Complete | `BookingReviewForm` on customer bookings page |
| Account / profile editor | ✅ Complete | `/account` — avatar, bio, location, districts, packages, brands, visibility |
| Avatar upload + compress | ✅ Complete | `lib/process-avatar-image.ts` |
| Location geocoding on save | ✅ Complete | `/api/geocode/forward` when saving account location |
| Home booking notifications bell | ✅ Complete | `HomeBookingBell` — pending/confirmed bookings (localStorage read receipts) |
| Home pending booking section | ✅ Complete | `HomeArtistPendingSection` / role-specific widgets on home |
| Favorite artists | 🔴 Missing | DB column `favorite_artist_ids` exists; dashboard shows hardcoded "12 saved" |
| Booking history page | 🔴 Missing | `AppRoutes.v2.customerBookings` planned; only dashboard bookings exist |
| Customer favorites page | 🔴 Missing | `AppRoutes.v2.customerFavorites` — no page |
| Public profile API | 🔴 Missing | `/api/profiles/[username]` returns 501 |
| Vanity URL `/@username` | 🔴 Missing | Planned in `AppRoutes.v2` only |
| Demo mode fallback artists | 🟡 Partial | Synthetic demo cards when DB empty on `/artists` |

---

## 3. Artist Features

| Feature | Status | Details |
|---------|--------|---------|
| Makeup artist signup | ✅ Complete | Role `makeup_artist`; starts `artist_verification_status: pending` |
| Admin verification gate | ✅ Complete | Public discovery requires `verified` status (`lib/artist/public-artists.ts`) |
| Artist dashboard overview | ✅ Complete | `/dashboard/makeup-artist` — stats, portfolio count, rating, packages |
| Service packages editor | ✅ Complete | Structured packages on `/account` (`profiles.service_packages` jsonb) |
| Specialties / style tags | ✅ Complete | Account page + `suggest-tags-field` |
| Cosmetic brands | ✅ Complete | Account page with brand suggestions |
| HCM service area districts | ✅ Complete | `hcm-district-multi-select` on account |
| Studio address | ✅ Complete | Account profile field |
| Public discovery listing | ✅ Complete | Verified + public artists in `/artists` and home |
| Client booking management | ✅ Complete | `/dashboard/makeup-artist/bookings` — accept/decline/complete pipeline |
| Model booking management | ✅ Complete | `/dashboard/makeup-artist/model-bookings` — artist-as-customer sessions |
| Book a model | ✅ Complete | `/book-model/[username]` — `ModelBookingForm` |
| Artist home pending requests | ✅ Complete | `HomeArtistPendingSection` |
| Artist weekly availability config | 🔴 Missing | DB table `artist_weekly_schedules` exists; no UI to create/edit |
| Availability blocks (time off) | 🔴 Missing | DB table `artist_availability_blocks` exists; no UI |
| Normalized service catalog | 🔴 Missing | DB `artist_services` table unused; app uses jsonb packages |
| Artist casting / looking for model | 📋 UI only | Role `artist_looking_model` has dashboard placeholder only |
| Artist v2 URL structure | 🔴 Missing | `/artist/*` routes in `AppRoutes.v2` — not built |
| Payment / payout | 🔴 Missing | `payment-status.ts` defines types only; no payment flow |

---

## 4. Booking Features

| Feature | Status | Details |
|---------|--------|---------|
| Create booking (customer → artist) | ✅ Complete | `POST /api/bookings/create` + `BookingForm` |
| Create booking (artist → model) | ✅ Complete | `ModelBookingForm` — `customerId === artistId` pattern |
| Availability slot API | ✅ Complete | `GET /api/availability/[artistId]/slots` |
| Slot generation engine | ✅ Complete | `lib/availability/slot-generator.ts` — weekly schedules, blocks, conflicts |
| Booking conflict detection | ✅ Complete | RPC `booking_has_conflict` + client-side checks |
| Asia/Ho_Chi_Minh timezone | ✅ Complete | `lib/availability/timezone.ts` |
| Status transition engine | ✅ Complete | `lib/booking/booking-engine.ts` — role-based valid transitions |
| Update booking status API | ✅ Complete | `PATCH /api/bookings/[id]/status` |
| Client-side booking CRUD | ✅ Complete | `lib/booking-storage.ts` |
| Booking activity audit log | ✅ Complete | Inserts to `booking_activity` on create/status change |
| Booking calendar UI | ✅ Complete | `booking-calendar.tsx` on customer/artist/model dashboards |
| Booking list cards + tabs | ✅ Complete | Filter by pending/upcoming/completed |
| Booking status badges + timeline | ✅ Complete | `booking-status-badge.tsx`, `booking-timeline.tsx` |
| Booking form fields | ✅ Complete | Address, phone, notes, service type, optional model |
| Dual status model (v2 + legacy) | 🟡 Partial | 12 DB statuses; mapping layers work but add complexity |
| Booking notifications queue | 🟡 Partial | `queueBookingNotification` writes to `notification_events` — **table not in migrations**; fails silently |
| Email/SMS/push reminders | 🔴 Missing | Event types defined; no delivery worker |
| Payment on booking | 🔴 Missing | No payment integration |
| Refund workflow | 🔴 Missing | Status `refunded` in schema; no UI or API |
| In-app notification inbox (DB) | 🔴 Missing | Home bell uses localStorage receipts, not `notification_events` |
| Artist availability empty by default | 🟡 Partial | Slots empty until schedules seeded manually in SQL |

---

## 5. Admin Features

| Feature | Status | Details |
|---------|--------|---------|
| Admin role + access gate | ✅ Complete | `requireAdminAccess` on admin layout/pages |
| Admin dashboard shell | ✅ Complete | `AdminDashboardShell` with sidebar nav |
| User search + list | ✅ Complete | `/dashboard/admin/users` — `AdminUsersManager` |
| Suspend / activate user | ✅ Complete | `PATCH /api/admin/users/[id]/status` |
| Delete user | ✅ Complete | `DELETE /api/admin/users/[id]` — service role, blocks last admin |
| Admin password reset | ✅ Complete | `POST /api/admin/reset-password` |
| Artist verification queue | ✅ Complete | `/dashboard/admin/artists` — approve/reject pending artists |
| Platform bookings view | ✅ Complete | `/dashboard/admin/bookings` — last 500 rows |
| Admin stats API | ✅ Complete | `GET /api/admin/stats` — users, artists, bookings, verifications |
| Admin overview page | 🟡 Partial | `/dashboard/admin` uses `MOCK_ADMIN_OVERVIEW_STATS`; API exists but not wired |
| Admin reports | 📋 UI only | `/dashboard/admin/reports` — `AdminPlaceholderSection` |
| Admin user role edit | 🟡 Partial | `adminUpdateUserAccount` supports role patch; UI exposure varies |
| Content moderation | 🔴 Missing | Permission `canModerateContent` defined; no feature |
| Admin v2 URL (`/admin/*`) | 🔴 Missing | Planned in `AppRoutes.v2` only |
| Orphaned `AdminConsoleShell` | 🔴 Missing | Duplicate layout component; unused |

---

## 6. Portfolio Features

| Feature | Status | Details |
|---------|--------|---------|
| Portfolio image upload | ✅ Complete | `/dashboard/makeup-artist/post` + `POST /api/portfolio/upload` |
| Portfolio video upload | ✅ Complete | MP4/MOV/WebM up to ~50 MB; Supabase Storage `portfolio` bucket |
| Image processing / optimize | ✅ Complete | `lib/portfolio/process-portfolio-image.ts` |
| Upload progress UI | ✅ Complete | `upload-progress-bar.tsx`, `upload-zone.tsx` |
| Portfolio metadata | ✅ Complete | Album, style tag, package name on upload |
| Normalized DB storage | ✅ Complete | `artist_portfolios` table |
| Portfolio gallery (artist) | ✅ Complete | `/dashboard/makeup-artist/portfolio` — filters, album grid |
| Bulk select + delete | ✅ Complete | Portfolio page select mode + DB delete |
| Portfolio on public profile | ✅ Complete | `/profile/[username]` — images + videos |
| Video preview (YouTube/Vimeo/direct) | ✅ Complete | `portfolio-video-preview.tsx` |
| Portfolio album grid | ✅ Complete | `portfolio-album-grid.tsx` — group by album |
| Storage bucket auto-setup | ✅ Complete | `POST /api/portfolio/setup-storage` + `ensure-portfolio-storage.ts` |
| Portfolio RLS (artist-only write) | ✅ Complete | Migration `20250520120000_portfolio_rls_fix.sql` |
| Legacy jsonb/array sync | 🟡 Partial | `profiles.portfolio_items`, `portfolio_image_urls` still synced alongside `artist_portfolios` |
| Model portfolio (dedicated) | 🟡 Partial | Models can set fields on account; no separate model portfolio flow |
| Private / unlisted portfolio | 🔴 Missing | Storage bucket is public read |
| Portfolio on `/artists/[username]` | 🔴 Missing | Uses legacy `/profile/[username]` |

---

## 7. Review Features

| Feature | Status | Details |
|---------|--------|---------|
| Post-service review form | ✅ Complete | `BookingReviewForm` — 1–5 stars + text feedback |
| Review on booking completion | ✅ Complete | Transitions `awaiting_feedback` → `completed` via `submitBookingFeedback` |
| Inline review on booking row | ✅ Complete | `bookings.customer_rating`, `customer_feedback`, `reviewed_at` |
| Normalized reviews table | 🟡 Partial | Upsert to `public.reviews` on submit — **column mismatch** (`body`/`status` sent vs schema `review_text`) may cause silent failure |
| Artist aggregate ratings | 🟡 Partial | RPC `refresh_artist_review_aggregates` called; `users.review_count` / `average_rating` not shown on public profiles |
| Legacy profile rating display | 🟡 Partial | Public profile shows `profiles.rating` / `profiles.reviews` (seeded 4.9 for new artists) |
| Public review list on profile | 🔴 Missing | No UI to list individual `reviews` rows |
| Review moderation | 🔴 Missing | No admin review tools |
| Model session reviews | 🔴 Missing | Reviews tied to customer→artist bookings only |
| One review per booking constraint | ✅ Complete | DB unique index on `reviews.booking_id` |

---

## 8. Missing Features

Features that are **planned, referenced, or partially scaffolded** but not delivered end-to-end.

### Authentication & account

- `/auth/callback` page for email verification deep links
- `/auth/account-suspended` dedicated UX
- Username-based login (DB RPC ready)
- REST `/api/auth/*` endpoints

### Customer

- Favorites save/browse/re-book flow
- Dedicated booking history and favorites pages (`AppRoutes.v2`)
- Public profile server API

### Artist

- Weekly availability schedule editor (critical for booking slots)
- Availability block / time-off editor
- Migration from jsonb `service_packages` to `artist_services` table
- Payment collection and artist payouts
- Casting / artist-looking-for-model workflow

### Model

- Functional model dashboard (currently placeholder cards)
- Model portfolio management beyond account text fields
- Model-specific public profile beyond directory listing

### Booking

- `notification_events` table + delivery workers (email, push, SMS)
- Payment integration (`payment-status.ts` unused)
- Refund processing UI
- Automated booking reminders

### Admin

- Reports and analytics module
- Real-time admin overview (wire `/api/admin/stats` to dashboard)
- Content moderation tools

### Platform & infrastructure

- Automated test suite
- `artist_looking_model` signup option
- v2 URL migration (`/customer/*`, `/artist/*`, `/model/*`, `/admin/*`, `/@username`)
- `/artists/[username]` canonical public profiles
- Email notification provider integration
- i18n split / `next-intl` migration

### Data model gaps (schema without UI)

| Table / object | Status |
|----------------|--------|
| `artist_weekly_schedules` | Schema ✅ · UI 🔴 |
| `artist_availability_blocks` | Schema ✅ · UI 🔴 |
| `artist_services` | Schema ✅ · UI 🔴 |
| `notification_events` | Referenced in code · **not in migrations** |
| `reviews` (full integration) | Schema ✅ · UI 🟡 |

---

## Feature Summary by Status

| Status | Count (approx.) |
|--------|-----------------|
| ✅ Complete | ~65 features |
| 🟡 Partial | ~18 features |
| 📋 UI only | ~4 features |
| 🔴 Missing | ~35+ features |

---

## Highest-Impact Gaps

1. **Artist availability UI** — without it, real artists get zero bookable slots.
2. **Favorites & customer history** — schema/columns exist; product flow does not.
3. **Notification delivery** — events queued to non-existent table; no email/push.
4. **Reviews display** — submission works (partially); public review feed and aggregates not surfaced.
5. **Admin overview** — real stats API exists but dashboard shows mock data.
6. **Auth callback / suspended pages** — broken or poor UX for edge cases.

---

*Generated: June 23, 2026 · Source: full codebase analysis*
