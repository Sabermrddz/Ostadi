-- ============================================================================
-- 0001 — Core schema
-- Algerian private-tutoring marketplace. Currency: DZD (integers, no decimals).
-- Runs verbatim on Supabase Cloud and on local Postgres (see local-shim.sql).
-- ============================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- enums ----
do $$ begin create type lesson_mode      as enum ('in_person','online','both');            exception when duplicate_object then null; end $$;
do $$ begin create type session_mode     as enum ('in_person','online');                    exception when duplicate_object then null; end $$;
do $$ begin create type verification_st  as enum ('pending','verified','rejected');         exception when duplicate_object then null; end $$;
do $$ begin create type session_status   as enum ('scheduled','completed','cancelled','no_show'); exception when duplicate_object then null; end $$;
do $$ begin create type attendance_st    as enum ('present','absent');                      exception when duplicate_object then null; end $$;
do $$ begin create type payment_status   as enum ('paid','pending','overdue');              exception when duplicate_object then null; end $$;
do $$ begin create type plan_tier        as enum ('free','basic','pro');                    exception when duplicate_object then null; end $$;
do $$ begin create type subscription_st  as enum ('active','expired','cancelled');          exception when duplicate_object then null; end $$;
do $$ begin create type report_status    as enum ('open','reviewed','closed');              exception when duplicate_object then null; end $$;
do $$ begin create type reporter_type    as enum ('visitor','student','guardian','teacher'); exception when duplicate_object then null; end $$;
do $$ begin create type notif_status     as enum ('queued','sent','failed');                exception when duplicate_object then null; end $$;

-- --------------------------------------------------------------- admins ----
-- Tiny admin panel: membership table, checked by is_admin() in RLS policies.
create table if not exists public.admin_users (
  user_id     uuid primary key references auth.users(id) on delete cascade,
  created_at  timestamptz not null default now()
);

-- ------------------------------------------------------------- teachers ----
create table if not exists public.teachers (
  id                        uuid primary key default gen_random_uuid(),
  user_id                   uuid not null unique references auth.users(id) on delete cascade,
  full_name                 text not null check (length(btrim(full_name)) between 3 and 120),
  bio                       text check (bio is null or length(bio) <= 2000),
  subjects                  text[] not null default '{}',
  levels                    text[] not null default '{}',
  wilaya                    text,
  price_per_session         integer check (price_per_session is null or (price_per_session >= 0 and price_per_session <= 100000)),
  lesson_mode               lesson_mode not null default 'in_person',
  verification_status       verification_st not null default 'pending',
  verification_document_url text,          -- PRIVATE. Never exposed by a public API.
  verification_note         text,
  profile_video_url         text,
  avatar_url                text,
  phone                     text,          -- PRIVATE. Contact runs through the platform.
  is_public                 boolean not null default false,
  created_at                timestamptz not null default now(),
  updated_at                timestamptz not null default now()
);

-- ------------------------------------------------------------- students ----
-- Records about minors. guardian_* fields are private to the owning teacher.
create table if not exists public.students (
  id              uuid primary key default gen_random_uuid(),
  teacher_id      uuid not null references public.teachers(id) on delete cascade,
  full_name       text not null check (length(btrim(full_name)) between 2 and 120),
  level           text,
  subject         text,
  guardian_phone  text check (guardian_phone is null or guardian_phone ~ '^(0)(5|6|7)[0-9]{8}$'),
  guardian_name   text,
  agreed_price    integer not null default 0 check (agreed_price >= 0 and agreed_price <= 100000),
  notes           text,
  is_active       boolean not null default true,
  created_at      timestamptz not null default now()
);

-- ------------------------------------------------------------- sessions ----
-- student_id is nullable: a marketplace trial booking has no student record yet,
-- it carries guest contact details until the teacher converts it.
create table if not exists public.sessions (
  id            uuid primary key default gen_random_uuid(),
  teacher_id    uuid not null references public.teachers(id) on delete cascade,
  student_id    uuid references public.students(id) on delete set null,
  scheduled_at  timestamptz not null,
  duration_min  integer not null default 60 check (duration_min between 15 and 480),
  mode          session_mode not null default 'in_person',
  status        session_status not null default 'scheduled',
  video_link    text,
  is_trial      boolean not null default false,
  guest_name    text,   -- PRIVATE (marketplace booking)
  guest_phone   text,   -- PRIVATE (guardian phone)
  guest_note    text,
  review_token  uuid not null default gen_random_uuid(), -- lets a guest review exactly one session
  created_at    timestamptz not null default now(),
  constraint sessions_party_present check (student_id is not null or guest_name is not null)
);

-- ----------------------------------------------------------- attendance ----
create table if not exists public.attendance (
  id          uuid primary key default gen_random_uuid(),
  session_id  uuid not null unique references public.sessions(id) on delete cascade,
  status      attendance_st not null,
  marked_at   timestamptz not null default now()
);

-- ------------------------------------------------------------- payments ----
create table if not exists public.payments (
  id          uuid primary key default gen_random_uuid(),
  teacher_id  uuid not null references public.teachers(id) on delete cascade,
  student_id  uuid not null references public.students(id) on delete cascade,
  month       date not null,          -- always stored as the 1st of the month
  amount      integer not null check (amount >= 0 and amount <= 10000000),
  status      payment_status not null default 'pending',
  due_date    date,
  paid_at     timestamptz,
  created_at  timestamptz not null default now(),
  unique (student_id, month)
);

-- -------------------------------------------------------------- reviews ----
create table if not exists public.reviews (
  id           uuid primary key default gen_random_uuid(),
  teacher_id   uuid not null references public.teachers(id) on delete cascade,
  student_id   uuid references public.students(id) on delete set null,
  session_id   uuid not null unique references public.sessions(id) on delete cascade, -- one review per session
  rating       smallint not null check (rating between 1 and 5),
  comment      text check (comment is null or length(comment) <= 1000),
  author_name  text,
  is_published boolean not null default true,
  created_at   timestamptz not null default now()
);

-- --------------------------------------------------------------- offers ----
create table if not exists public.offers (
  id               uuid primary key default gen_random_uuid(),
  teacher_id       uuid not null references public.teachers(id) on delete cascade,
  title            text not null check (length(btrim(title)) between 3 and 120),
  description      text check (description is null or length(description) <= 600),
  discounted_price integer not null check (discounted_price >= 0 and discounted_price <= 10000000),
  is_active        boolean not null default true,
  created_at       timestamptz not null default now()
);

-- -------------------------------------------------------- subscriptions ----
create table if not exists public.subscriptions (
  id          uuid primary key default gen_random_uuid(),
  teacher_id  uuid not null unique references public.teachers(id) on delete cascade,
  plan        plan_tier not null default 'free',
  status      subscription_st not null default 'active',
  starts_at   timestamptz not null default now(),
  ends_at     timestamptz,
  created_at  timestamptz not null default now()
);

-- Audit trail for manual plan changes; the future payment gateway writes here too.
create table if not exists public.subscription_events (
  id               uuid primary key default gen_random_uuid(),
  subscription_id  uuid not null references public.subscriptions(id) on delete cascade,
  from_plan        plan_tier,
  to_plan          plan_tier not null,
  reason           text,
  provider         text not null default 'manual',   -- 'manual' | 'chargily' | ...
  provider_ref     text,
  actor_user_id    uuid references auth.users(id) on delete set null,
  created_at       timestamptz not null default now()
);

-- -------------------------------------------------------------- reports ----
create table if not exists public.reports (
  id                 uuid primary key default gen_random_uuid(),
  reporter_type      reporter_type not null default 'visitor',
  reporter_id        uuid references auth.users(id) on delete set null,
  reporter_contact   text,
  target_teacher_id  uuid not null references public.teachers(id) on delete cascade,
  reason             text not null check (length(btrim(reason)) between 10 and 1000),
  status             report_status not null default 'open',
  handled_note       text,
  created_at         timestamptz not null default now()
);

-- -------------------------------------------------- notifications outbox ----
-- Event placeholder: absence alerts, new bookings, payment reminders.
-- No SMS/WhatsApp integration yet — a worker will drain this table later.
create table if not exists public.notifications (
  id          uuid primary key default gen_random_uuid(),
  teacher_id  uuid references public.teachers(id) on delete cascade,
  channel     text not null default 'sms',           -- sms | whatsapp | email | in_app
  event_type  text not null,                          -- student.absent | booking.created | payment.due
  recipient   text,
  payload     jsonb not null default '{}'::jsonb,
  status      notif_status not null default 'queued',
  created_at  timestamptz not null default now(),
  sent_at     timestamptz
);

-- ------------------------------------------------------------ reference ----
create table if not exists public.wilayas (
  code  smallint primary key,
  name_ar text not null,
  name_fr text not null
);

create table if not exists public.subjects_ref (
  slug    text primary key,
  name_ar text not null,
  name_fr text not null
);

create table if not exists public.levels_ref (
  slug    text primary key,
  name_ar text not null,
  name_fr text not null,
  stage   text not null   -- primary | middle | secondary | higher
);
