-- Run once in Supabase: SQL Editor -> New query -> paste -> Run.
create table if not exists public.pipelines (
  id text primary key,
  name text not null,
  stages jsonb not null default '[]',
  synced_at timestamptz
);

create table if not exists public.opportunities (
  id text primary key,
  pipeline_id text,
  stage_id text,
  status text,
  source text,
  monetary_value numeric default 0,
  assigned_to text,
  created_at timestamptz,
  updated_at timestamptz,
  last_stage_change_at timestamptz,
  last_status_change_at timestamptz,
  synced_at timestamptz
);
create index if not exists opportunities_pipeline_idx on public.opportunities (pipeline_id);
create index if not exists opportunities_synced_idx on public.opportunities (synced_at);

create table if not exists public.sync_runs (
  id bigserial primary key,
  started_at timestamptz default now(),
  finished_at timestamptz,
  ok boolean,
  pipelines int,
  opportunities int,
  note text
);

-- Lock the tables: row level security on, no policies = the public (anon) key can read nothing.
-- Only the service-role key (used server-side by the Netlify function and sync) can access them.
alter table public.pipelines enable row level security;
alter table public.opportunities enable row level security;
alter table public.sync_runs enable row level security;
