-- ============================================================================
-- 0004 — Indexes (search paths must stay fast with thousands of teachers)
-- ============================================================================

-- Marketplace search: subject / level / wilaya / price / mode
create index if not exists idx_teachers_listed
  on public.teachers (verification_status, is_public);
create index if not exists idx_teachers_wilaya
  on public.teachers (wilaya) where is_public and verification_status = 'verified';
create index if not exists idx_teachers_price
  on public.teachers (price_per_session) where is_public and verification_status = 'verified';
create index if not exists idx_teachers_mode
  on public.teachers (lesson_mode) where is_public and verification_status = 'verified';
create index if not exists idx_teachers_subjects_gin
  on public.teachers using gin (subjects);
create index if not exists idx_teachers_levels_gin
  on public.teachers using gin (levels);
-- free-text on name + bio (trigram, works for Arabic and French)
create extension if not exists pg_trgm;
create index if not exists idx_teachers_name_trgm
  on public.teachers using gin (full_name gin_trgm_ops);

create index if not exists idx_teachers_user_id on public.teachers (user_id);

-- Dashboard hot paths
create index if not exists idx_students_teacher     on public.students (teacher_id, is_active);
create index if not exists idx_sessions_teacher_at  on public.sessions (teacher_id, scheduled_at desc);
create index if not exists idx_sessions_student     on public.sessions (student_id);
create index if not exists idx_sessions_trial       on public.sessions (teacher_id, is_trial, status);
create index if not exists idx_payments_teacher     on public.payments (teacher_id, month desc);
create index if not exists idx_payments_status      on public.payments (teacher_id, status);
create index if not exists idx_reviews_teacher      on public.reviews (teacher_id) where is_published;
create index if not exists idx_offers_teacher       on public.offers (teacher_id) where is_active;
create index if not exists idx_reports_status       on public.reports (status, created_at desc);
create index if not exists idx_notifications_status on public.notifications (status, created_at desc);
