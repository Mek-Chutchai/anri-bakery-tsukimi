-- ============================================================================
-- Tsukimi: Thanks & Wishes — schema
--
-- Write path:  browser -> Edge Function `submit-message` (service_role) -> insert
-- Read path:   browser -> PostgREST select / Realtime, restricted by RLS
--
-- `anon` gets SELECT on `messages` only. It has no INSERT/UPDATE/DELETE policy
-- anywhere, so the filter and rate limit in the Edge Function cannot be
-- bypassed by calling PostgREST directly with the (public) anon key.
-- ============================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- messages
-- ---------------------------------------------------------------------------
create table if not exists public.messages (
  id            uuid        primary key default gen_random_uuid(),

  kind          text        not null check (kind in ('thanks', 'wish')),
  body          text        not null check (char_length(body) between 1 and 100),
  nickname      text                 check (nickname is null or char_length(nickname) between 1 and 20),

  status        text        not null default 'visible'
                            check (status in ('visible', 'hidden', 'flagged')),

  -- Presentation is assigned once, at insert, so a note keeps the same face
  -- forever instead of reshuffling on every page load.
  shape         smallint    not null check (shape between 0 and 4),   -- SHAPES index
  color         smallint    not null check (color between 0 and 6),   -- PALETTE index
  rot           smallint    not null check (rot between -8 and 8),    -- degrees of tilt

  -- The thanks and the wish from one submit share a submission_id, so the
  -- results page can highlight "your" notes via ?highlight=<submission_id>.
  submission_id uuid        not null,

  -- Seed rows shipped so the moon is not empty at launch; delete in one go
  -- with `delete from public.messages where is_demo;`
  is_demo       boolean     not null default false,

  created_at    timestamptz not null default now()
);

-- Wall query: newest visible first, optionally narrowed to one kind.
create index if not exists messages_wall_idx
  on public.messages (status, created_at desc);
create index if not exists messages_kind_idx
  on public.messages (kind, status, created_at desc);
-- Highlight lookup after a submit.
create index if not exists messages_submission_idx
  on public.messages (submission_id);

-- ---------------------------------------------------------------------------
-- rate_limit_log
--
-- Deliberately a separate table rather than a column on `messages`.
-- Hiding a client_hash column would mean exposing `messages` through a view,
-- and Supabase Realtime broadcasts from tables and evaluates RLS on the table
-- (not the view) — anon would stop receiving inserts. Keeping the hash out of
-- `messages` entirely lets anon read the table directly, so Realtime works.
-- ---------------------------------------------------------------------------
create table if not exists public.rate_limit_log (
  id          bigserial   primary key,
  client_hash text        not null,   -- sha256(ip + user-agent + DAILY_SALT); not PII
  created_at  timestamptz not null default now()
);

create index if not exists rate_limit_idx
  on public.rate_limit_log (client_hash, created_at desc);

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------
alter table public.messages       enable row level security;
alter table public.rate_limit_log enable row level security;

drop policy if exists "anon reads visible messages" on public.messages;
create policy "anon reads visible messages"
  on public.messages
  for select
  to anon, authenticated
  using (status = 'visible');

-- rate_limit_log intentionally has no policy at all: service_role only.

-- ---------------------------------------------------------------------------
-- Realtime
-- ---------------------------------------------------------------------------
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename  = 'messages'
  ) then
    alter publication supabase_realtime add table public.messages;
  end if;
end
$$;

-- ---------------------------------------------------------------------------
-- Housekeeping: drop rate-limit rows older than 48h.
-- Schedule with pg_cron if available, otherwise it is harmless to leave.
-- ---------------------------------------------------------------------------
create or replace function public.prune_rate_limit_log()
returns void
language sql
security definer
set search_path = public
as $$
  delete from public.rate_limit_log where created_at < now() - interval '48 hours';
$$;

revoke all on function public.prune_rate_limit_log() from public, anon, authenticated;
