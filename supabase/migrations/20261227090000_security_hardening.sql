-- ============================================================================
-- StudyBud security hardening (applies after 20261121120000_public_table_grants).
--
-- The app talks to Supabase directly from the browser with the public
-- (publishable/anon) key. That key is not a secret, so the database must do the
-- real access control. This migration closes the broad grants that earlier
-- migrations added and makes the safe default explicit:
--
--   1. anon (signed-out) can read only intentionally public content:
--      school_houses, study_techniques, study_subjects. No anon writes.
--   2. signed-in users keep SELECT/INSERT/UPDATE/DELETE on tables; RLS still
--      decides which rows they may touch. DDL-like privileges are removed.
--   3. Every known private table has Row Level Security (RLS) enabled.
--   4. Direct execute on public functions is revoked from anon/authenticated.
--      Triggers and SECURITY DEFINER helpers still work because they run as
--      the table owner, not as the caller.
--   5. Future tables/sequences are not automatically exposed to anon.
--
-- Replayable: every step is idempotent and guarded to tables that exist.
-- Run the verification queries at the end in the Supabase SQL editor.
-- ============================================================================

begin;

-- ---------------------------------------------------------------- schema level
revoke create on schema public from public, anon, authenticated;
grant usage on schema public to anon, authenticated, service_role;

-- --------------------------------------------------------------- table grants
-- Remove every anon privilege first, then re-add only the public reads.
revoke all on all tables in schema public from anon;
revoke truncate, references, trigger on all tables in schema public from anon, authenticated;
revoke truncate, references, trigger on all tables in schema public from public;

do $$
begin
  if to_regclass('public.school_houses') is not null then
    grant select on table public.school_houses to anon;
  end if;
  if to_regclass('public.study_techniques') is not null then
    grant select on table public.study_techniques to anon;
  end if;
  if to_regclass('public.study_subjects') is not null then
    grant select on table public.study_subjects to anon;
  end if;
end
$$;

-- Signed-in users need sequence access for identity/serial columns on insert.
revoke all on all sequences in schema public from anon;
grant usage, select on all sequences in schema public to authenticated, service_role;

-- Future objects created by the migration role should not hand anon any access.
alter default privileges in schema public revoke select on tables from anon;
alter default privileges in schema public revoke all on sequences from anon;
alter default privileges in schema public revoke truncate, references, trigger on tables from authenticated;

-- ------------------------------------------------------------------ RLS guard
-- Enable RLS on every known private table. Tables without a policy will deny
-- all client access, which is the safe default. Public content tables keep
-- their read policies created by earlier migrations.
do $$
declare
  target_table text;
  owner_column text;
begin
  foreach target_table in array array[
    'atoms', 'logs', 'study_assignments', 'study_practice_logs',
    'study_reviews', 'mind_logs', 'mind_offload_items', 'mind_wins',
    'tasks', 'focus_sessions', 'profiles', 'habits', 'study_materials',
    'user_onboarding', 'chat_history', 'flashcard_decks', 'flashcards'
  ]
  loop
    if to_regclass(format('public.%I', target_table)) is null then
      raise notice 'studybud: skipping % (table does not exist)', target_table;
      continue;
    end if;

    owner_column := case when target_table = 'profiles' then 'id' else 'user_id' end;
    if not exists (
      select 1
      from information_schema.columns
      where table_schema = 'public'
        and table_name = target_table
        and column_name = owner_column
    ) then
      raise notice 'studybud: skipping % (no % column)', target_table, owner_column;
      continue;
    end if;

    execute format('alter table public.%I enable row level security', target_table);

    if not exists (
      select 1 from pg_policies
      where schemaname = 'public' and tablename = target_table
    ) then
      raise warning 'studybud: RLS is on for % but it has no policies (all client access is denied)', target_table;
    end if;
  end loop;
end
$$;

-- --------------------------------------------------------- function privileges
-- PostgreSQL grants EXECUTE on new functions to PUBLIC by default. The app
-- uses no public RPCs, so remove direct execute rights from clients. RLS
-- policies call auth.uid() (auth schema) and are not affected.
do $$
declare
  fn record;
begin
  for fn in
    select p.oid::regprocedure as signature
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.prokind = 'f'
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', fn.signature);
  end loop;
end
$$;

commit;

-- ============================================================================
-- Verification (run these in the SQL editor after applying):
--
-- 1. Tables that do not have RLS enabled in the public schema (expect none):
--    select c.relname
--    from pg_class c join pg_namespace n on n.oid = c.relnamespace
--    where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity;
--
-- 2. Anonymous privileges left on public tables (expect only the 3 public reads):
--    select table_name, privilege_type
--    from information_schema.role_table_grants
--    where grantee = 'anon' and table_schema = 'public'
--    order by table_name, privilege_type;
--
-- 3. Policies that are always true (review each one):
--    select tablename, policyname, cmd, roles, qual, with_check
--    from pg_policies where schemaname = 'public' and (qual = 'true' or with_check = 'true');
--
-- 4. Client-executable functions (expect none):
--    select p.oid::regprocedure
--    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
--    where n.nspname = 'public' and has_function_privilege('authenticated', p.oid, 'execute');
-- ============================================================================
