-- Outreach OS — Supabase schema.
-- Run this once in the Supabase Dashboard -> SQL Editor (or via psql).
-- Then seed with: npm run seed:supabase
--
-- Model: one JSONB document per state/*.json file. This preserves the exact
-- types the UI and the agents already use, and keeps the agent JSON-write
-- contract intact (agents write JSON files, a seed pushes them up here).

create table if not exists public.app_state (
  key        text primary key,
  data       jsonb not null,
  updated_at timestamptz not null default now()
);

-- Keep updated_at fresh on every write.
create or replace function public.app_state_touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_app_state_touch on public.app_state;
create trigger trg_app_state_touch
  before update on public.app_state
  for each row execute function public.app_state_touch_updated_at();

-- Row Level Security: the dashboard reads with the anon key.
alter table public.app_state enable row level security;

-- Public read access (dashboard is read-only from the browser).
drop policy if exists "app_state read" on public.app_state;
create policy "app_state read"
  on public.app_state
  for select
  using (true);

-- Writes are performed only by the seed script using the service_role key,
-- which bypasses RLS. No insert/update policy is granted to anon on purpose.
