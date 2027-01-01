# أستاذي · Ostadi

A two-sided private-tutoring platform for Algeria.

* **For teachers** — a SaaS management tool: students, schedule, attendance, monthly payments, offers, statistics and subscription.
* **For families** — a public marketplace: search a verified teacher by subject, level, wilaya, price and lesson mode, read reviews, book a trial session and report a profile.

Arabic and French, RTL first, DZD only, Next.js App Router + Supabase-shaped Postgres.

---

## Screenshots

### Arabic landing page
The public home page in Arabic, with a full RTL layout, hero section, live marketplace stats, pricing, FAQ and signup call-to-action.

![Ostadi — Arabic landing page](docs/screenshots/home-ar.jpg)

### Marketplace search
Families can search verified teachers by subject, level, wilaya, price and lesson mode, then compare ratings and profiles.

![Marketplace search](docs/screenshots/teachers-ar.jpg)

### Teacher profile and trial booking
Each public teacher profile shows verification status, subjects, levels, offers, reviews and a trial-session booking form.

![Public teacher profile](docs/screenshots/teacher-profile-ar.jpg)

### Teacher dashboard
The teacher workspace brings together today's sessions, pending bookings, monthly revenue, student counts and a six-month revenue chart.

![Teacher dashboard](docs/screenshots/dashboard-ar.jpg)

All screenshots are captured from the running app using the seeded demo data.

---

## 1. Run it locally

Prerequisites: **Node.js 20+**, **npm**, and a local **PostgreSQL 17** server.

```bash
# 1. Install dependencies
npm install

# 2. Create the database (adjust the user/port for your Postgres setup)
createdb -U postgres ostadi

# 3. Configure the environment
cp .env.example .env.local     # or copy the file manually; .env.local is gitignored

# 4. Apply the local shim and migrations, then load demo data
npm run db:migrate             # supabase/local-shim.sql + supabase/migrations/*.sql
npm run db:seed                # 220 marketplace teachers, sessions, payments, reviews

# 5. Start the app
npm run dev                    # http://localhost:3000 → redirects to /ar
```

The default local connection strings in `.env.example` expect:

* Postgres on `127.0.0.1:5432`, database `ostadi`
* admin/migration user `postgres` (set `ADMIN_DATABASE_URL` to your own superuser if different)
* app pool user `authenticator` / password `ostadi_local_dev` — created automatically by `supabase/local-shim.sql`

`db:migrate` runs `supabase/local-shim.sql` first. That file recreates the Supabase primitives (`auth` schema, `anon` / `authenticated` / `service_role`, `auth.uid()`) on plain PostgreSQL, so the same RLS policies run locally and in the cloud.

### Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Dev server on `0.0.0.0:3000` |
| `npm run build` / `npm start` | Production build and server |
| `npm run db:migrate` | Applies `supabase/local-shim.sql` then every `supabase/migrations/*.sql` (`SKIP_SHIM=1` skips the shim for real Supabase) |
| `npm run db:seed` | Truncates and repopulates demo data |
| `npm run test:validate` | Runs the pre-launch checklist against the running app and writes `VALIDATION-REPORT.md` |

### Demo accounts — password `password123`

| Email | Role |
| --- | --- |
| `prof@ostadi.dz` | Teacher, pro plan, verified, published (سمير بوعزيز, Sétif) |
| `admin@ostadi.dz` | Admin panel at `/ar/admin` |
| `teacher0@ostadi.dz` … `teacher219@ostadi.dz` | Bulk marketplace teachers |

> Never commit `.env` or `.env.local`. Only `.env.example` (with placeholders) belongs in git.

---

## 2. Switching to a hosted Supabase project

Auth, storage, payments and database access sit behind adapters. Moving to Supabase is an environment change plus running the migrations.

1. Create the Supabase project.
2. Run `supabase/migrations/0001…0005` in order with the Supabase SQL editor or CLI. **Do not run `local-shim.sql`** — Supabase already provides the `auth` schema, roles and `auth.uid()`.
3. Set the environment in `.env.local` (or your deploy provider):

```dotenv
AUTH_SECRET=change-me-to-a-long-random-string

DB_DRIVER=supabase
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...

# Use the Supabase connection pooler URLs. The app connects as the app role;
# migrations/seed use ADMIN_DATABASE_URL.
DATABASE_URL=postgresql://postgres.<ref>:<password>@aws-0-<region>.pooler.supabase.com:6543/postgres
ADMIN_DATABASE_URL=postgresql://postgres.<ref>:<password>@aws-0-<region>.pooler.supabase.com:5432/postgres

STORAGE_DRIVER=supabase
PAYMENT_PROVIDER=manual
```

4. Create two Supabase Storage buckets:
   * `verification-documents` — **private** (verification documents are streamed only through the admin-only `/api/admin/documents` route)
   * `avatars` — public
5. Run migrations with `SKIP_SHIM=1 npm run db:migrate` (or `supabase db push`), then seed if you want demo data.

The migrations are written in real Supabase primitives — `auth.uid()`, RLS policies per role, column-level grants and `security_invoker` views — so the security model you test locally is the security model you get in the cloud. Locally, every request opens a transaction, `SET LOCAL ROLE authenticated`, and sets `request.jwt.claims`, exactly the way PostgREST does; RLS is genuinely exercised, not simulated.

### Payments

`PAYMENT_PROVIDER=manual` today: an upgrade request is queued and an admin flips the plan. `src/lib/payments/gateway.ts` holds the `PaymentGateway` interface, the price table, and a `ChargilyGateway` stub marked **FUTURE INTEGRATION POINT**. Every plan change in the whole codebase funnels through one function, `applyPlanChange()` — the future webhook calls it with `provider: "chargily"` and a provider reference, and nothing else changes.

---

## 3. Architecture

```
src/
  app/
    [locale]/            ar | fr — root layout, dir switches with the locale
      page.tsx           marketing home
      teachers/          marketplace search + public profile
      (auth)/            login, signup wizard, forgot, reset
      dashboard/         teacher app: overview, students, sessions, payments,
                         offers, profile, subscription, notifications
      admin/             verification queue, reports, plans
      review/[sessionId] token-gated one-time review
      privacy/ terms/
    api/                 30 route handlers, envelope {ok, data} / {ok, error}
  lib/
    db.ts                pg pool + asAnon / asUser / asService + SSL config
    auth/                AuthProvider interface + local bcrypt/JWT and Supabase implementations
    services/            every SQL query lives here, RLS-scoped
    i18n/                typed dictionaries ar.ts / fr.ts, formatDZD, formatDate
    validation.ts        zod schemas — the backend never trusts the client
    payments/            manual gateway + Chargily integration point
    storage/             local filesystem + Supabase Storage adapters
  components/            marketing, auth, public, dashboard, ui, icons
supabase/
  local-shim.sql         local-only: auth schema, roles, auth.uid()
  migrations/            0001 schema · 0002 functions+triggers · 0003 RLS
                         0004 indexes · 0005 wilayas/subjects/levels
scripts/                 migrate.ts · seed.ts · validate.ts · db-config.ts
docs/screenshots/        app screenshots used in this README
```

**Pattern.** A server page calls a service (which runs as the signed-in Postgres role), then hands plain rows plus the dictionary to a `"use client"` component that mutates through `fetch` and calls `router.refresh()`. No client-side data fetching on first paint, no math done in the browser — the dashboard numbers come from `teacher_dashboard_stats()` and `teacher_revenue_series()` in SQL.

**Business rules live in the database**, not only in the API:

| Rule | Where |
| --- | --- |
| Free plan = 5 students max | `tg_enforce_student_limit` trigger |
| Free plan cannot publish a profile | `tg_enforce_public_profile` trigger |
| Online session gets a Jitsi link | `tg_session_video_link` trigger |
| Pending payment past due becomes overdue | `refresh_overdue_payments()` |
| One review per completed session | unique constraint + trigger |
| Downgrade unpublishes the profile | `tg_subscription_downgrade` |
| Absence queues a guardian alert | `tg_attendance_notify` → `notifications` outbox |
| Teachers cannot self-verify or edit admin-controlled fields | `tg_protect_teacher_privileges` trigger |

That is why a direct `INSERT` as the teacher's own role still fails once the plan limit is reached — the check is not in a controller someone can route around.

---

## 4. Plans

| | free | basic | pro |
| --- | --- | --- | --- |
| Students | 5 | unlimited | unlimited |
| Public profile | no | yes | yes |
| Online booking | no | no | yes |
| Offers | 1 | 5 | 20 |
| Price | 0 DZD | 4 900 DZD / year | 9 900 DZD / year |

Stored in the `plan_limits` table, read by the triggers — change a row, the whole product follows.

---

## 5. Trust & safety

The platform connects adults with children, so a few things are deliberate:

* A profile appears in search only when `is_public = true` **and** `verification_status = 'verified'`. Verification is a human decision taken in the admin panel after reading an uploaded ID document.
* Verification documents live in a private bucket; they are served only through `/api/admin/documents`, admin-only.
* Guardian phone numbers are never selectable by the `anon` role — enforced by column grants, not by remembering to omit a field.
* There is no anonymous chat surface between teacher and student, by design.
* Every public profile carries a report button; reports go to a queue teachers cannot read, not even about themselves.
* Privacy policy and terms are published in both languages and state the intermediary role explicitly.

---

## 6. Validation

`npm run test:validate` runs 89 checks against the running app: HTTP-level product behaviour, direct-SQL attacks as the `anon` and `authenticated` roles, raw-response inspection for private fields, an EXPLAIN on the search query, and a source scan for hardcoded copy. It writes `VALIDATION-REPORT.md`.

Current state: **89/89 passing**.
