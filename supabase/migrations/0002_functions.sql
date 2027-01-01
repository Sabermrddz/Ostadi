-- ============================================================================
-- 0002 — Business logic in the database
-- Everything here is enforced server-side: plan limits, Jitsi link generation,
-- payment status, absence events. The UI cannot bypass any of it.
-- ============================================================================

-- ------------------------------------------------------------- helpers -----
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select exists (select 1 from public.admin_users a where a.user_id = auth.uid());
$$;

create or replace function public.current_teacher_id()
returns uuid
language sql
stable
security definer
set search_path = public, auth
as $$
  select t.id from public.teachers t where t.user_id = auth.uid();
$$;

-- Single source of truth for what each plan may do.
create or replace function public.plan_limits(p plan_tier)
returns jsonb
language sql
immutable
as $$
  select case p
    when 'free'  then '{"max_students": 5,    "public_profile": false, "online_booking": false, "max_offers": 1}'::jsonb
    when 'basic' then '{"max_students": null, "public_profile": true,  "online_booking": false, "max_offers": 5}'::jsonb
    when 'pro'   then '{"max_students": null, "public_profile": true,  "online_booking": true,  "max_offers": 20}'::jsonb
  end;
$$;

create or replace function public.teacher_plan(p_teacher_id uuid)
returns plan_tier
language sql
stable
security definer
set search_path = public
as $$
  select case when s.status = 'active' and (s.ends_at is null or s.ends_at > now())
              then s.plan else 'free'::plan_tier end
  from public.subscriptions s
  where s.teacher_id = p_teacher_id;
$$;

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists trg_teachers_updated_at on public.teachers;
create trigger trg_teachers_updated_at before update on public.teachers
  for each row execute function public.set_updated_at();

-- ------------------------------------- every new teacher gets a free plan ---
create or replace function public.tg_teacher_bootstrap_subscription()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.subscriptions (teacher_id, plan, status)
  values (new.id, 'free', 'active')
  on conflict (teacher_id) do nothing;
  return new;
end $$;

drop trigger if exists trg_teacher_bootstrap_subscription on public.teachers;
create trigger trg_teacher_bootstrap_subscription after insert on public.teachers
  for each row execute function public.tg_teacher_bootstrap_subscription();

-- ------------------------------------- teachers cannot self-verify/impersonate
-- Verification is a human decision taken in the admin panel. RLS already
-- scopes updates to the teacher's own row; this trigger stops that row from
-- touching admin-controlled columns. Only `authenticated` non-admin sessions
-- are constrained: service_role (signup bootstrap) and the DB owner (seeds,
-- migrations) are trusted.
create or replace function public.tg_protect_teacher_privileges()
returns trigger
language plpgsql
as $$
begin
  if current_user <> 'authenticated' or public.is_admin() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.verification_status := 'pending';
    new.verification_note := null;
    new.verification_document_url := null;
    new.is_public := false;
    return new;
  end if;

  if new.user_id is distinct from old.user_id then
    raise exception 'FORBIDDEN: user_id cannot be changed'
      using errcode = 'insufficient_privilege';
  end if;

  if new.verification_document_url is distinct from old.verification_document_url then
    -- Uploading a new document always resets verification and unpublishes.
    new.verification_status := 'pending';
    new.verification_note := null;
    new.is_public := false;
    return new;
  end if;

  if new.verification_status is distinct from old.verification_status
     and new.verification_status <> 'pending' then
    raise exception 'FORBIDDEN: verification status is admin-controlled'
      using errcode = 'insufficient_privilege';
  end if;

  if new.verification_note is distinct from old.verification_note
     and new.verification_note is not null then
    raise exception 'FORBIDDEN: verification note is admin-controlled'
      using errcode = 'insufficient_privilege';
  end if;

  return new;
end $$;

drop trigger if exists trg_protect_teacher_privileges on public.teachers;
create trigger trg_protect_teacher_privileges before insert or update on public.teachers
  for each row execute function public.tg_protect_teacher_privileges();

-- --------------------------------------------- free plan: 5 students max ---
create or replace function public.tg_enforce_student_quota()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_limit int;
  v_count int;
begin
  v_limit := (public.plan_limits(public.teacher_plan(new.teacher_id)) ->> 'max_students')::int;
  if v_limit is null then
    return new;   -- unlimited
  end if;
  select count(*) into v_count from public.students s where s.teacher_id = new.teacher_id;
  if v_count >= v_limit then
    raise exception 'PLAN_LIMIT_STUDENTS: plan allows % students', v_limit
      using errcode = 'check_violation';
  end if;
  return new;
end $$;

drop trigger if exists trg_enforce_student_quota on public.students;
create trigger trg_enforce_student_quota before insert on public.students
  for each row execute function public.tg_enforce_student_quota();

-- ------------------------------- public profile requires a paid plan -------
create or replace function public.tg_enforce_public_profile()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.is_public and not coalesce((public.plan_limits(public.teacher_plan(new.id)) ->> 'public_profile')::boolean, false) then
    raise exception 'PLAN_LIMIT_PUBLIC_PROFILE: current plan cannot publish a public profile'
      using errcode = 'check_violation';
  end if;
  return new;
end $$;

drop trigger if exists trg_enforce_public_profile on public.teachers;
create trigger trg_enforce_public_profile before update of is_public on public.teachers
  for each row when (new.is_public) execute function public.tg_enforce_public_profile();

-- Downgrading a plan must immediately unpublish profiles it no longer covers.
create or replace function public.tg_subscription_downgrade_cleanup()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not coalesce((public.plan_limits(new.plan) ->> 'public_profile')::boolean, false)
     or new.status <> 'active' then
    update public.teachers set is_public = false
    where id = new.teacher_id and is_public = true;
  end if;
  return new;
end $$;

drop trigger if exists trg_subscription_downgrade_cleanup on public.subscriptions;
create trigger trg_subscription_downgrade_cleanup after update on public.subscriptions
  for each row execute function public.tg_subscription_downgrade_cleanup();

-- ---------------------------------- online session => unique Jitsi room ----
create or replace function public.tg_session_video_link()
returns trigger
language plpgsql
as $$
begin
  if new.mode = 'online' then
    if new.video_link is null or btrim(new.video_link) = '' then
      new.video_link := 'https://meet.jit.si/ostadi-' || replace(new.id::text, '-', '');
    end if;
  else
    new.video_link := null;
  end if;
  return new;
end $$;

drop trigger if exists trg_session_video_link on public.sessions;
create trigger trg_session_video_link before insert or update of mode on public.sessions
  for each row execute function public.tg_session_video_link();

-- ------------------------------------- absence => queued guardian alert ----
create or replace function public.tg_absence_notification()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_teacher uuid;
  v_student_name text;
  v_phone text;
  v_when timestamptz;
begin
  if new.status <> 'absent' then
    return new;
  end if;

  select se.teacher_id, se.scheduled_at,
         coalesce(st.full_name, se.guest_name),
         coalesce(st.guardian_phone, se.guest_phone)
    into v_teacher, v_when, v_student_name, v_phone
  from public.sessions se
  left join public.students st on st.id = se.student_id
  where se.id = new.session_id;

  insert into public.notifications (teacher_id, channel, event_type, recipient, payload)
  values (
    v_teacher, 'sms', 'student.absent', v_phone,
    jsonb_build_object(
      'session_id', new.session_id,
      'student_name', v_student_name,
      'scheduled_at', v_when,
      'marked_at', new.marked_at
    )
  );
  return new;
end $$;

drop trigger if exists trg_absence_notification on public.attendance;
create trigger trg_absence_notification after insert or update of status on public.attendance
  for each row execute function public.tg_absence_notification();

-- ------------------------------- marketplace booking => teacher alert ------
create or replace function public.tg_booking_notification()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.is_trial then
    insert into public.notifications (teacher_id, channel, event_type, recipient, payload)
    values (
      new.teacher_id, 'in_app', 'booking.created', null,
      jsonb_build_object(
        'session_id', new.id,
        'scheduled_at', new.scheduled_at,
        'mode', new.mode,
        'guest_name', new.guest_name
      )
    );
  end if;
  return new;
end $$;

drop trigger if exists trg_booking_notification on public.sessions;
create trigger trg_booking_notification after insert on public.sessions
  for each row execute function public.tg_booking_notification();

-- ------------------------------------------- payments: derived statuses ----
create or replace function public.tg_payment_normalize()
returns trigger
language plpgsql
as $$
begin
  new.month := date_trunc('month', new.month)::date;
  if new.due_date is null then
    new.due_date := (new.month + interval '1 month - 1 day')::date;
  end if;
  if new.status = 'paid' then
    new.paid_at := coalesce(new.paid_at, now());
  else
    new.paid_at := null;
    new.status := case when new.due_date < current_date then 'overdue'::payment_status
                       else 'pending'::payment_status end;
  end if;
  return new;
end $$;

drop trigger if exists trg_payment_normalize on public.payments;
create trigger trg_payment_normalize before insert or update on public.payments
  for each row execute function public.tg_payment_normalize();

-- Idempotent sweep (call from pg_cron / Supabase scheduled function, daily).
create or replace function public.refresh_overdue_payments()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare v_rows integer;
begin
  update public.payments
     set status = 'overdue'
   where status = 'pending' and due_date < current_date;
  get diagnostics v_rows = row_count;
  return v_rows;
end $$;

-- ------------------------------------------------ reviews: one per session -
-- A review is only allowed once the session is actually completed.
create or replace function public.tg_review_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare v_status session_status; v_teacher uuid;
begin
  select status, teacher_id into v_status, v_teacher
  from public.sessions where id = new.session_id;

  if v_status is null then
    raise exception 'REVIEW_SESSION_NOT_FOUND' using errcode = 'check_violation';
  end if;
  if v_status <> 'completed' then
    raise exception 'REVIEW_SESSION_NOT_COMPLETED: session must be completed before it can be reviewed'
      using errcode = 'check_violation';
  end if;
  new.teacher_id := v_teacher;   -- never trust a client-supplied teacher_id
  return new;
end $$;

drop trigger if exists trg_review_guard on public.reviews;
create trigger trg_review_guard before insert on public.reviews
  for each row execute function public.tg_review_guard();

-- ------------------------------------------------------ dashboard stats ----
-- One aggregation round-trip. SECURITY INVOKER on purpose: RLS still applies,
-- so a teacher can never compute another teacher's numbers.
create or replace function public.teacher_dashboard_stats(p_teacher_id uuid)
returns jsonb
language sql
stable
as $$
  select jsonb_build_object(
    'active_students', (
      select count(*) from public.students s
      where s.teacher_id = p_teacher_id and s.is_active
    ),
    'total_students', (
      select count(*) from public.students s where s.teacher_id = p_teacher_id
    ),
    'month_revenue', (
      select coalesce(sum(p.amount), 0) from public.payments p
      where p.teacher_id = p_teacher_id
        and p.status = 'paid'
        and p.month = date_trunc('month', current_date)::date
    ),
    'month_expected', (
      select coalesce(sum(p.amount), 0) from public.payments p
      where p.teacher_id = p_teacher_id
        and p.month = date_trunc('month', current_date)::date
    ),
    'overdue_count', (
      select count(*) from public.payments p
      where p.teacher_id = p_teacher_id and p.status = 'overdue'
    ),
    'overdue_amount', (
      select coalesce(sum(p.amount), 0) from public.payments p
      where p.teacher_id = p_teacher_id and p.status = 'overdue'
    ),
    'today_sessions', (
      select count(*) from public.sessions se
      where se.teacher_id = p_teacher_id
        and se.scheduled_at >= date_trunc('day', now())
        and se.scheduled_at <  date_trunc('day', now()) + interval '1 day'
        and se.status <> 'cancelled'
    ),
    'pending_bookings', (
      select count(*) from public.sessions se
      where se.teacher_id = p_teacher_id and se.is_trial and se.status = 'scheduled'
    ),
    'avg_rating', (
      select round(avg(r.rating)::numeric, 2) from public.reviews r
      where r.teacher_id = p_teacher_id and r.is_published
    ),
    'reviews_count', (
      select count(*) from public.reviews r
      where r.teacher_id = p_teacher_id and r.is_published
    )
  );
$$;

-- Revenue for the last N months (dashboard chart), aggregated in SQL.
create or replace function public.teacher_revenue_series(p_teacher_id uuid, p_months integer default 6)
returns table (month date, paid integer, expected integer)
language sql
stable
as $$
  with months as (
    select (date_trunc('month', current_date) - (n || ' month')::interval)::date as m
    from generate_series(greatest(p_months, 1) - 1, 0, -1) as n
  )
  select m as month,
         coalesce(sum(p.amount) filter (where p.status = 'paid'), 0)::int as paid,
         coalesce(sum(p.amount), 0)::int as expected
  from months
  left join public.payments p
    on p.teacher_id = p_teacher_id and p.month = months.m
  group by m
  order by m;
$$;
