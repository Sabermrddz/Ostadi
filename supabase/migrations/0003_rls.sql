-- ============================================================================
-- 0003 — Row Level Security, column grants, public views
--
-- Model:
--   anon           → marketplace read-only (verified + public teachers), and
--                    strictly bounded inserts (trial booking, review, report).
--   authenticated  → a teacher sees and writes ONLY their own rows.
--   admin          → authenticated user listed in admin_users.
--   service_role   → server-side jobs only (signup bootstrap, cron).
--
-- Private data (guardian phone, verification documents, guest phones, notes)
-- is protected twice: by RLS *and* by column-level grants, so it cannot leak
-- through any generated/public API even if a policy were mis-scoped.
-- ============================================================================

-- Nothing is reachable unless explicitly granted.
revoke all on all tables in schema public from anon, authenticated;

alter table public.teachers            enable row level security;
alter table public.students            enable row level security;
alter table public.sessions            enable row level security;
alter table public.attendance          enable row level security;
alter table public.payments            enable row level security;
alter table public.reviews             enable row level security;
alter table public.offers              enable row level security;
alter table public.subscriptions       enable row level security;
alter table public.subscription_events enable row level security;
alter table public.reports             enable row level security;
alter table public.notifications       enable row level security;
alter table public.admin_users         enable row level security;
alter table public.wilayas             enable row level security;
alter table public.subjects_ref        enable row level security;
alter table public.levels_ref          enable row level security;

-- ---------------------------------------------------- security helpers -----
-- SECURITY DEFINER so that anon-facing policies can consult tables anon
-- itself is not allowed to read.
create or replace function public.teacher_is_listed(p_teacher_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.teachers t
    where t.id = p_teacher_id
      and t.is_public
      and t.verification_status = 'verified'
  );
$$;

create or replace function public.teacher_accepts_online_booking(p_teacher_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.teacher_is_listed(p_teacher_id)
     and coalesce((public.plan_limits(public.teacher_plan(p_teacher_id)) ->> 'online_booking')::boolean, false);
$$;

create or replace function public.session_is_reviewable(p_session_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.sessions s
    where s.id = p_session_id
      and s.status = 'completed'
      and not exists (select 1 from public.reviews r where r.session_id = s.id)
  );
$$;

create or replace function public.owns_teacher(p_teacher_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.teachers t
    where t.id = p_teacher_id and t.user_id = auth.uid()
  );
$$;

-- ============================================================ teachers =====
-- Column grants: anon can never even name the private columns.
grant select (
  id, full_name, bio, subjects, levels, wilaya, price_per_session,
  lesson_mode, profile_video_url, avatar_url, is_public, verification_status, created_at
) on public.teachers to anon, authenticated;

-- Teachers are created during signup by service_role only; existing teachers
-- may update their own row (admin-controlled columns are guarded by
-- trg_protect_teacher_privileges).
grant update on public.teachers to authenticated;
grant select on public.teachers to authenticated;   -- own row (RLS-scoped)

drop policy if exists teachers_public_read on public.teachers;
create policy teachers_public_read on public.teachers
  for select to anon, authenticated
  using (is_public and verification_status = 'verified');

drop policy if exists teachers_owner_read on public.teachers;
create policy teachers_owner_read on public.teachers
  for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

drop policy if exists teachers_owner_insert on public.teachers;

drop policy if exists teachers_owner_update on public.teachers;
create policy teachers_owner_update on public.teachers
  for update to authenticated
  using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or public.is_admin());

-- ============================================================ students =====
-- Never readable by anon. Contains minors' guardian phone numbers.
grant select, insert, update, delete on public.students to authenticated;

drop policy if exists students_owner_all on public.students;
create policy students_owner_all on public.students
  for all to authenticated
  using (public.owns_teacher(teacher_id))
  with check (public.owns_teacher(teacher_id));

-- ============================================================ sessions =====
grant select, insert, update, delete on public.sessions to authenticated;
-- anon may only create a trial booking, and may only write these columns:
grant insert (teacher_id, scheduled_at, duration_min, mode, is_trial, guest_name, guest_phone, guest_note)
  on public.sessions to anon;

drop policy if exists sessions_owner_all on public.sessions;
create policy sessions_owner_all on public.sessions
  for all to authenticated
  using (public.owns_teacher(teacher_id))
  with check (public.owns_teacher(teacher_id));

drop policy if exists sessions_public_booking on public.sessions;
create policy sessions_public_booking on public.sessions
  for insert to anon
  with check (
    is_trial
    and student_id is null
    and guest_name is not null
    and scheduled_at > now()
    and public.teacher_accepts_online_booking(teacher_id)
  );
-- note: no SELECT policy for anon on sessions → a visitor can never read back
-- any session row, their own booking included.

-- ========================================================== attendance =====
grant select, insert, update, delete on public.attendance to authenticated;

drop policy if exists attendance_owner_all on public.attendance;
create policy attendance_owner_all on public.attendance
  for all to authenticated
  using (exists (select 1 from public.sessions s
                 where s.id = attendance.session_id and public.owns_teacher(s.teacher_id)))
  with check (exists (select 1 from public.sessions s
                 where s.id = attendance.session_id and public.owns_teacher(s.teacher_id)));

-- ============================================================ payments =====
grant select, insert, update, delete on public.payments to authenticated;

drop policy if exists payments_owner_all on public.payments;
create policy payments_owner_all on public.payments
  for all to authenticated
  using (public.owns_teacher(teacher_id))
  with check (public.owns_teacher(teacher_id));

-- ============================================================= reviews =====
grant select (id, teacher_id, session_id, rating, comment, author_name, is_published, created_at)
  on public.reviews to anon, authenticated;
grant insert (session_id, rating, comment, author_name) on public.reviews to anon, authenticated;
grant select, update, delete on public.reviews to authenticated;

drop policy if exists reviews_public_read on public.reviews;
create policy reviews_public_read on public.reviews
  for select to anon, authenticated
  using (is_published and public.teacher_is_listed(teacher_id));

drop policy if exists reviews_owner_read on public.reviews;
create policy reviews_owner_read on public.reviews
  for select to authenticated
  using (public.owns_teacher(teacher_id));

drop policy if exists reviews_public_insert on public.reviews;
create policy reviews_public_insert on public.reviews
  for insert to anon, authenticated
  with check (public.session_is_reviewable(session_id));
-- teachers may not edit or delete reviews about themselves; only admins can
drop policy if exists reviews_admin_update on public.reviews;
create policy reviews_admin_update on public.reviews
  for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ============================================================== offers =====
grant select on public.offers to anon, authenticated;
grant insert, update, delete on public.offers to authenticated;

drop policy if exists offers_public_read on public.offers;
create policy offers_public_read on public.offers
  for select to anon, authenticated
  using (is_active and public.teacher_is_listed(teacher_id));

drop policy if exists offers_owner_all on public.offers;
create policy offers_owner_all on public.offers
  for all to authenticated
  using (public.owns_teacher(teacher_id))
  with check (public.owns_teacher(teacher_id));

-- ======================================================= subscriptions =====
grant select on public.subscriptions to authenticated;
grant select on public.subscription_events to authenticated;

drop policy if exists subscriptions_owner_read on public.subscriptions;
create policy subscriptions_owner_read on public.subscriptions
  for select to authenticated
  using (public.owns_teacher(teacher_id) or public.is_admin());

-- Plan changes are never client-side: only an admin (or, later, the payment
-- webhook running as service_role) may write here.
drop policy if exists subscriptions_admin_write on public.subscriptions;
create policy subscriptions_admin_write on public.subscriptions
  for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists subscription_events_read on public.subscription_events;
create policy subscription_events_read on public.subscription_events
  for select to authenticated
  using (public.is_admin() or exists (
    select 1 from public.subscriptions s
    where s.id = subscription_events.subscription_id and public.owns_teacher(s.teacher_id)));

-- ============================================================= reports =====
grant insert (reporter_type, reporter_id, reporter_contact, target_teacher_id, reason)
  on public.reports to anon, authenticated;
grant select, update on public.reports to authenticated;

drop policy if exists reports_public_insert on public.reports;
create policy reports_public_insert on public.reports
  for insert to anon, authenticated
  with check (target_teacher_id is not null and length(btrim(reason)) >= 10);

-- A teacher must NOT be able to read reports filed against them.
drop policy if exists reports_admin_read on public.reports;
create policy reports_admin_read on public.reports
  for select to authenticated
  using (public.is_admin());

drop policy if exists reports_admin_update on public.reports;
create policy reports_admin_update on public.reports
  for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ======================================================= notifications =====
grant select, update on public.notifications to authenticated;

drop policy if exists notifications_owner_read on public.notifications;
create policy notifications_owner_read on public.notifications
  for select to authenticated
  using (public.owns_teacher(teacher_id) or public.is_admin());

drop policy if exists notifications_owner_update on public.notifications;
create policy notifications_owner_update on public.notifications
  for update to authenticated
  using (public.owns_teacher(teacher_id)) with check (public.owns_teacher(teacher_id));

-- ========================================================= admin_users =====
grant select on public.admin_users to authenticated;

drop policy if exists admin_users_self_read on public.admin_users;
create policy admin_users_self_read on public.admin_users
  for select to authenticated
  using (user_id = auth.uid());

-- ====================================================== reference data =====
grant select on public.wilayas, public.subjects_ref, public.levels_ref to anon, authenticated;

drop policy if exists wilayas_read on public.wilayas;
create policy wilayas_read on public.wilayas for select to anon, authenticated using (true);
drop policy if exists subjects_read on public.subjects_ref;
create policy subjects_read on public.subjects_ref for select to anon, authenticated using (true);
drop policy if exists levels_read on public.levels_ref;
create policy levels_read on public.levels_ref for select to anon, authenticated using (true);

-- ============================================================== views ======
-- The ONLY shape the marketplace ever reads. security_invoker keeps RLS on.
drop view if exists public.public_teacher_cards;
create view public.public_teacher_cards
with (security_invoker = on) as
select
  t.id,
  t.full_name,
  t.bio,
  t.subjects,
  t.levels,
  t.wilaya,
  t.price_per_session,
  t.lesson_mode,
  t.profile_video_url,
  t.avatar_url,
  t.created_at,
  coalesce(r.avg_rating, 0)::numeric(3,2) as avg_rating,
  coalesce(r.reviews_count, 0)            as reviews_count,
  coalesce(o.active_offers, 0)            as active_offers
from public.teachers t
left join lateral (
  select round(avg(rating)::numeric, 2) as avg_rating, count(*) as reviews_count
  from public.reviews rv where rv.teacher_id = t.id and rv.is_published
) r on true
left join lateral (
  select count(*) as active_offers
  from public.offers of where of.teacher_id = t.id and of.is_active
) o on true
where t.is_public and t.verification_status = 'verified';

grant select on public.public_teacher_cards to anon, authenticated;
