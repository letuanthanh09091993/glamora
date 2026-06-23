# Glamora — Project Folder Structure

Tree view of the repository (excluding `node_modules/`, `.git/`, `.next/`).

**Stats:** ~201 source files · 52 `app/` routes · 52 `components/` · 70 `lib/` modules · 9 SQL migrations

---

## Root

```
glamora/
├── app/                          # Next.js App Router (pages + API)
├── components/                   # React UI components
├── lib/                          # Business logic, Supabase, utilities
├── supabase/                     # Database migrations
├── docs/                         # Architecture documentation
├── public/                       # Static assets
├── Claude Project/               # Project docs & exports
├── .vscode/                      # Editor debug config
│
├── middleware.ts                 # Supabase session refresh (route matcher)
├── next.config.ts                # Next.js config
├── package.json                  # Dependencies (Next 16, React 19, Supabase)
├── package-lock.json
├── tsconfig.json                 # TypeScript config
├── postcss.config.mjs            # Tailwind CSS 4 PostCSS
├── eslint.config.mjs             # ESLint (Next.js preset)
├── .gitignore
├── README.md                     # Default create-next-app readme
├── AUDIT_REPORT.md               # Codebase audit (generated)
└── FOLDER_STRUCTURE.md           # This file
```

---

## `app/` — Pages & API Routes

```
app/
├── layout.tsx                    # Root layout (fonts, AuthProvider, LanguageProvider)
├── page.tsx                      # Home page
├── globals.css                   # Global styles + CSS variables
│
├── account/
│   ├── layout.tsx
│   └── page.tsx                  # Profile editor (avatar, bio, packages, districts)
│
├── artists/
│   └── page.tsx                  # Public artist directory
│
├── models/
│   ├── page.tsx                  # Public model directory
│   └── [slug]/
│       └── page.tsx              # Demo model showcase
│
├── profile/
│   └── [username]/
│       └── page.tsx              # Legacy public profile page
│
├── spotlight/
│   └── [slug]/
│       └── page.tsx              # Demo artist showcase
│
├── book/
│   └── [username]/
│       └── page.tsx              # Customer → artist booking
│
├── book-model/
│   └── [username]/
│       └── page.tsx              # Artist → model booking
│
├── debug-auth/
│   └── page.tsx                  # Dev auth/cookie diagnostics
│
├── auth/
│   ├── login/page.tsx
│   ├── signup/page.tsx
│   ├── forgot-password/page.tsx
│   ├── reset-password/page.tsx
│   └── verify-email/page.tsx
│
├── dashboard/
│   ├── layout.tsx                # Shared dashboard wrapper
│   ├── page.tsx                  # Role router (redirects by role)
│   │
│   ├── customer/
│   │   ├── layout.tsx
│   │   ├── page.tsx              # Customer overview
│   │   └── bookings/page.tsx     # Booking calendar + reviews
│   │
│   ├── makeup-artist/
│   │   ├── page.tsx              # Artist stats overview
│   │   ├── bookings/page.tsx     # Client booking pipeline
│   │   ├── model-bookings/page.tsx
│   │   ├── portfolio/page.tsx    # Portfolio gallery
│   │   └── post/page.tsx         # Upload new portfolio media
│   │
│   ├── model/
│   │   ├── page.tsx              # Model dashboard (placeholder)
│   │   └── bookings/page.tsx     # Incoming artist bookings
│   │
│   ├── artist-looking-model/
│   │   └── page.tsx              # Casting dashboard (placeholder)
│   │
│   └── admin/
│       ├── layout.tsx            # AdminDashboardShell
│       ├── page.tsx              # Admin overview (mock stats)
│       ├── users/page.tsx
│       ├── artists/page.tsx      # Verification queue
│       ├── bookings/page.tsx
│       └── reports/page.tsx      # Placeholder
│
└── api/
    ├── auth/
    │   ├── login/route.ts        # Stub (501)
    │   └── signup/route.ts       # Stub (501)
    │
    ├── profiles/
    │   └── [username]/route.ts   # Stub (501)
    │
    ├── bookings/
    │   ├── create/route.ts       # POST — create booking
    │   └── [id]/
    │       └── status/route.ts   # PATCH — status transitions
    │
    ├── availability/
    │   └── [artistId]/
    │       └── slots/route.ts    # GET — day slot generation
    │
    ├── portfolio/
    │   ├── upload/route.ts       # POST — media upload
    │   └── setup-storage/route.ts
    │
    ├── geocode/
    │   ├── forward/route.ts      # Address → coordinates
    │   └── reverse/route.ts      # Coordinates → district
    │
    └── admin/
        ├── stats/route.ts
        ├── bookings/route.ts
        ├── reset-password/route.ts
        └── users/
            ├── [id]/route.ts     # DELETE user
            └── [id]/
                └── status/route.ts  # PATCH suspend/activate
```

---

## `components/` — UI Components

```
components/
├── providers/
│   ├── auth-provider.tsx         # Supabase session + UserAccount context
│   └── language-provider.tsx     # VN/EN toggle (localStorage)
│
├── ui/                           # Design system primitives
│   ├── app-button.tsx
│   ├── app-input.tsx
│   ├── app-card.tsx
│   ├── app-logo-link.tsx
│   ├── page-shell.tsx
│   ├── site-header.tsx
│   ├── section-header.tsx
│   ├── notice.tsx
│   ├── empty-state.tsx
│   ├── loading-state.tsx
│   ├── language-switcher.tsx
│   ├── role-badge.tsx
│   ├── hcm-district-multi-select.tsx
│   └── suggest-tags-field.tsx
│
├── auth/
│   ├── auth-shell.tsx            # Shared auth page layout
│   └── role-card.tsx             # Signup role picker
│
├── dashboard/
│   ├── dashboard-shell.tsx       # Role dashboard layout
│   └── dashboard-nav.tsx         # Role-aware navigation
│
├── booking/
│   ├── booking-form.tsx          # Customer → artist booking
│   ├── model-booking-form.tsx    # Artist → model booking
│   ├── booking-calendar.tsx
│   ├── booking-list-card.tsx
│   ├── booking-list-tabs.tsx
│   ├── booking-status-badge.tsx
│   ├── booking-timeline.tsx
│   ├── booking-review-form.tsx
│   ├── booking-request-meta.tsx
│   ├── booking-page-layout.tsx
│   └── booking-form-progress.tsx
│
├── admin/
│   ├── admin-dashboard-shell.tsx # Active admin layout
│   ├── admin-console-shell.tsx   # Orphaned duplicate layout
│   ├── admin-users-manager.tsx
│   ├── admin-artist-approvals.tsx
│   ├── admin-bookings-manager.tsx
│   ├── admin-overview-stat-card.tsx
│   ├── admin-section-header.tsx
│   └── admin-placeholder-section.tsx
│
├── portfolio/
│   ├── portfolio-album-grid.tsx
│   └── portfolio-video-preview.tsx
│
├── upload/
│   ├── upload-zone.tsx
│   ├── upload-progress-bar.tsx
│   ├── upload-spinner.tsx
│   ├── upload-feedback-toast.tsx
│   └── portfolio-media-preview-card.tsx
│
├── home/
│   ├── beauty-magazine-section.tsx
│   ├── home-booking-bell.tsx
│   ├── home-artist-pending-section.tsx
│   └── home-model-pending-section.tsx
│
├── marketplace/
│   └── artist-marketplace-card.tsx
│
└── debug/
    └── auth-debug-client.tsx
```

---

## `lib/` — Business Logic & Utilities

```
lib/
├── app-routes.ts                 # Canonical URL constants (+ v2 planned routes)
├── auth-types.ts                 # UserRole, UserAccount, PortfolioItem types
├── role-meta.ts                  # Role → dashboard path mapping
├── permissions.ts                # Capability / permission model
├── i18n.ts                       # Bilingual UI strings (VN/EN)
│
├── auth/
│   ├── auth-client.ts            # signIn, signOut, signUp wrappers
│   ├── client-actions.ts         # Password reset, email verification
│   ├── rbac.ts                   # Route access helpers
│   ├── app-user.ts               # Dashboard path, admin checks
│   ├── fetch-db-auth-row.ts      # SSR auth row fetch
│   ├── account-from-db-row.ts    # DB row → UserAccount mapper
│   ├── recovery-session.ts
│   ├── sanitize.ts
│   └── admin-access-debug.ts
│
├── auth-storage.ts               # Legacy name — public directory + admin user ops
├── profile-storage.ts            # Profile update client
├── booking-storage.ts            # Client-side booking CRUD
├── booking-types.ts
├── booking-notification-receipts.ts  # localStorage notification receipts
│
├── booking/
│   ├── booking-engine.ts         # Status transition validation
│   ├── booking-status.ts         # Status enums + lifecycle phases
│   └── payment-status.ts
│
├── bookings/
│   └── bookings-repository.ts    # DB mapping, conflicts, activity log
│
├── availability/
│   ├── slot-generator.ts         # Day slot generation
│   ├── availability-repository.ts
│   ├── availability-types.ts
│   └── timezone.ts               # Asia/Ho_Chi_Minh
│
├── portfolio/
│   ├── portfolio-upload-client.ts
│   ├── portfolio-media-upload.ts
│   ├── fetch-artist-portfolio.ts
│   ├── use-artist-portfolio-items.ts
│   ├── process-portfolio-image.ts
│   ├── ensure-portfolio-storage.ts
│   └── portfolio-state-debug.ts
│
├── portfolio-media.ts            # Dedup, filters, stable item lists
├── portfolio-video-url.ts
│
├── supabase/
│   ├── client.ts                 # Browser Supabase client (canonical)
│   ├── browser-client.ts         # @deprecated alias
│   ├── server.ts                 # Server component client
│   ├── server-admin-client.ts    # Service role (admin ops)
│   ├── middleware-client.ts
│   ├── create-route-supabase.ts  # API route handler client
│   ├── users-repository.ts       # User/profile/portfolio DB access
│   ├── update-session.ts         # Middleware session refresh
│   ├── safe-fetch.ts             # Resilient fetch wrapper
│   ├── auth-errors.ts            # Supabase error → i18n key
│   └── server-cookie-debug.ts
│
├── admin/
│   ├── require-admin-page.ts     # Server admin gate
│   ├── fetch-admin-users.ts
│   ├── admin-nav.ts
│   └── mock-overview-stats.ts
│
├── artist/
│   ├── public-artists.ts         # Discoverability rules
│   ├── fetch-public-artists.ts
│   └── discovery-index.ts
│
├── notifications/
│   └── booking-notifications.ts  # Queue events on status change
│
├── ui/
│   └── design-tokens.ts          # Tailwind class tokens (glamora.*)
│
├── featured-demo-profiles.ts     # Demo artist data for empty DB
├── model-demo-profiles.ts
├── beauty-articles.ts            # Home magazine content
├── artists-directory-filters.ts
├── models-directory-filters.ts
├── hcm-districts.ts
├── cosmetic-brand-suggestions.ts
├── service-packages.ts
├── nearby-match.ts               # Geocode normalization
├── process-avatar-image.ts
├── vnd-format.ts
├── site-url.ts
├── home-role-theme.ts
└── role-badge-theme.ts
```

---

## `supabase/` — Database Migrations

```
supabase/
└── migrations/
    ├── 20250513120000_glamora_core.sql              # users, profiles, bookings, portfolios, RLS
    ├── 20250513120001_booking_counterparty_users.sql
    ├── 20250514120002_signup_availability_rpcs.sql
    ├── 20250515120000_auth_admin_security.sql       # account_status, verification, triggers
    ├── 20250516120000_handle_new_user_transactional.sql
    ├── 20250517120000_get_my_app_user.sql
    ├── 20250518120000_marketplace_booking_engine.sql # services, reviews, availability, conflicts
    ├── 20250519120000_portfolio_storage_bucket.sql
    └── 20250520120000_portfolio_rls_fix.sql
```

---

## `docs/`

```
docs/
└── architecture-auth-supabase.md   # localStorage → Supabase migration notes
```

---

## `public/`

```
public/
├── file.svg
├── vercel.svg
└── window.svg
```

---

## `Claude Project/` — Documentation Exports

```
Claude Project/
├── AUDIT_REPORT.md               # Full codebase audit
└── DATABASE_SCHEMA.sql.csv       # Schema export
```

---

## `.vscode/`

```
.vscode/
└── launch.json                   # Next.js debug configuration
```

---

## Excluded from Tree

| Path | Reason |
|------|--------|
| `node_modules/` | Third-party dependencies (~thousands of files) |
| `.git/` | Version control metadata |
| `.next/` | Next.js build output (generated) |

---

## Quick Reference — Entry Points

| Concern | Primary file(s) |
|---------|-----------------|
| App bootstrap | `app/layout.tsx` |
| Session / auth | `middleware.ts`, `components/providers/auth-provider.tsx` |
| Routing constants | `lib/app-routes.ts` |
| User types | `lib/auth-types.ts` |
| DB access | `lib/supabase/users-repository.ts` |
| Booking logic | `lib/booking/booking-engine.ts`, `lib/bookings/bookings-repository.ts` |
| Availability | `lib/availability/slot-generator.ts`, `app/api/availability/[artistId]/slots/route.ts` |
| i18n | `lib/i18n.ts`, `components/providers/language-provider.tsx` |
| Styling tokens | `lib/ui/design-tokens.ts`, `app/globals.css` |

---

*Generated: June 23, 2026*
