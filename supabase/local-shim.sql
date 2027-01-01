-- ============================================================================
-- LOCAL DEV SHIM — DO NOT RUN ON SUPABASE
-- ----------------------------------------------------------------------------
-- Supabase Cloud already provides: the `auth` schema, `auth.users`,
-- `auth.uid()`, `auth.role()`, and the roles anon / authenticated /
-- service_role. This file recreates *exactly* those primitives on a plain
-- PostgreSQL instance so that every migration in supabase/migrations/ and every
-- RLS policy can run verbatim, unmodified, both locally and on Supabase.
--
-- Local request flow mirrors PostgREST:
--   SET LOCAL ROLE authenticated;
--   SET LOCAL request.jwt.claims = '{"sub":"<user uuid>","role":"authenticated"}';
-- ============================================================================

create extension if not exists pgcrypto;

-- Roles ----------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then
    create role anon nologin noinherit;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then
    create role authenticated nologin noinherit;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then
    create role service_role nologin noinherit bypassrls;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticator') then
    -- the login role the connection pool uses; it only ever SET ROLEs
    create role authenticator login noinherit password 'ostadi_local_dev';
  end if;
end
$$;

grant anon, authenticated, service_role to authenticator;

-- auth schema ----------------------------------------------------------------
create schema if not exists auth;

create table if not exists auth.users (
  id                   uuid primary key default gen_random_uuid(),
  email                text unique not null,
  encrypted_password   text not null,
  phone                text,
  email_confirmed_at   timestamptz,
  raw_user_meta_data   jsonb not null default '{}'::jsonb,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);

-- Password recovery tokens (Supabase Auth handles this natively in the cloud)
create table if not exists auth.recovery_tokens (
  token       text primary key,
  user_id     uuid not null references auth.users(id) on delete cascade,
  expires_at  timestamptz not null,
  used_at     timestamptz
);

create or replace function auth.uid()
returns uuid
language sql
stable
as $$
  select nullif(
    coalesce(
      current_setting('request.jwt.claim.sub', true),
      (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')
    ),
    ''
  )::uuid
$$;

create or replace function auth.role()
returns text
language sql
stable
as $$
  select coalesce(
    nullif(current_setting('request.jwt.claim.role', true), ''),
    (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role'),
    'anon'
  )
$$;

create or replace function auth.email()
returns text
language sql
stable
as $$
  select nullif(
    (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'email'),
    ''
  )
$$;

grant usage on schema auth to anon, authenticated, service_role;
-- On Supabase Cloud the auth schema is written to through the Auth Admin API
-- (supabase.auth.admin.*), never with SQL. Locally the LocalAuthProvider plays
-- that role itself, so it needs write access to the two auth tables.
grant select on auth.users to authenticated;
grant all on auth.users, auth.recovery_tokens to service_role;

-- Supabase grants these by default; replicate so migrations behave identically.
grant usage on schema public to anon, authenticated, service_role;
alter default privileges in schema public
  grant all on tables to service_role;
alter default privileges in schema public
  grant all on sequences to service_role;
