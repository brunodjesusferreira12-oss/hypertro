-- Hypertro connected accounts
-- Execute this once in Supabase SQL Editor if your project already has the main schema.

create table if not exists public.connected_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null check (provider in ('strava')),
  provider_user_id text not null,
  display_name text,
  avatar_url text,
  scopes text[] not null default '{}',
  access_token text,
  refresh_token text,
  token_type text,
  expires_at timestamptz,
  provider_data jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, provider),
  unique (provider, provider_user_id)
);

drop trigger if exists set_connected_accounts_updated_at on public.connected_accounts;
create trigger set_connected_accounts_updated_at before update on public.connected_accounts for each row execute function public.set_updated_at();

create index if not exists connected_accounts_user_provider_idx on public.connected_accounts(user_id, provider);

alter table public.connected_accounts enable row level security;

drop policy if exists "connected_accounts_select_own" on public.connected_accounts;
drop policy if exists "connected_accounts_insert_own" on public.connected_accounts;
drop policy if exists "connected_accounts_update_own" on public.connected_accounts;
drop policy if exists "connected_accounts_delete_own" on public.connected_accounts;

create policy "connected_accounts_select_own" on public.connected_accounts for select using (auth.uid() = user_id);
create policy "connected_accounts_insert_own" on public.connected_accounts for insert with check (auth.uid() = user_id);
create policy "connected_accounts_update_own" on public.connected_accounts for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "connected_accounts_delete_own" on public.connected_accounts for delete using (auth.uid() = user_id);
