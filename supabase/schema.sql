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

-- ---------------------------------------------------------------------------
-- v2 (2026-12-30): contacts + AGENT object reporting, saved report snapshots
-- ---------------------------------------------------------------------------
alter table public.opportunities add column if not exists contact_id text;

-- Contacts: flags and categories only - no names, emails, phones or addresses.
create table if not exists public.contacts (
  id text primary key,
  date_added timestamptz,
  date_updated timestamptz,
  last_activity timestamptz,
  type text,
  source text,
  attribution text,
  has_email boolean,
  has_phone boolean,
  has_company boolean,
  has_address boolean,
  country text,
  state text,
  assigned_to text,
  tags text[] default '{}',
  dnd_status text,            -- none | workflow | opt_out
  synced_at timestamptz
);

-- AGENT custom object records. Agent email is stored only as a SHA-256 fingerprint.
create table if not exists public.agent_records (
  id text primary key,
  created_at timestamptz,
  created_source text,
  agent_name text,
  email_hash text,
  has_email boolean,
  has_phone boolean,
  company text,
  is_deal boolean,
  building text,
  unit text,
  has_buyer boolean,
  contract_type text,
  contract_date date,
  contract_date_raw text,
  unit_price numeric,
  commission text,
  salesperson text,
  linked_contacts int default 0,
  synced_at timestamptz
);

create table if not exists public.users (
  id text primary key,
  name text,
  synced_at timestamptz
);

-- One pre-computed report per tab, written by each sync. The page reads only these.
create table if not exists public.report_snapshots (
  tab text primary key,
  data jsonb not null,
  created_at timestamptz default now()
);

alter table public.contacts enable row level security;
alter table public.agent_records enable row level security;
alter table public.users enable row level security;
alter table public.report_snapshots enable row level security;
