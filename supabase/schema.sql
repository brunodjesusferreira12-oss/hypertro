-- Hypertro Supabase schema
-- Execute this file in Supabase SQL Editor after creating the project.

create extension if not exists "pgcrypto";

do $$ begin
  create type public.exercise_type as enum ('strength', 'cardio', 'functional');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.exercise_level as enum ('beginner', 'intermediate', 'advanced');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.session_status as enum ('in_progress', 'completed', 'cancelled');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.goal_type as enum ('weight', 'frequency', 'load', 'time', 'muscle_mass');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.goal_status as enum ('active', 'completed', 'paused', 'cancelled');
exception when duplicate_object then null;
end $$;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  full_name text not null default 'Atleta Hypertro',
  avatar_url text,
  height_cm numeric(5,2) check (height_cm is null or height_cm between 80 and 250),
  current_weight_kg numeric(6,2) check (current_weight_kg is null or current_weight_kg between 20 and 400),
  initial_weight_kg numeric(6,2) check (initial_weight_kg is null or initial_weight_kg between 20 and 400),
  desired_weight_kg numeric(6,2) check (desired_weight_kg is null or desired_weight_kg between 20 and 400),
  main_goal text,
  birth_date date,
  sex text check (sex is null or sex in ('male', 'female', 'other')),
  activity_level text check (activity_level is null or activity_level in ('sedentary', 'light', 'moderate', 'active', 'athlete')),
  primary_goal text check (primary_goal is null or primary_goal in ('muscle_gain', 'fat_loss', 'performance', 'wellness', 'other')),
  goal_deadline_months integer check (goal_deadline_months is null or goal_deadline_months between 1 and 60),
  onboarding_completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles add column if not exists birth_date date;
alter table public.profiles add column if not exists sex text;
alter table public.profiles add column if not exists activity_level text;
alter table public.profiles add column if not exists primary_goal text;
alter table public.profiles add column if not exists goal_deadline_months integer;
alter table public.profiles add column if not exists onboarding_completed_at timestamptz;

create table if not exists public.exercises (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  is_system boolean not null default false,
  name text not null check (char_length(name) >= 2),
  primary_muscle text not null,
  secondary_muscles text[] not null default '{}',
  equipment text,
  exercise_type public.exercise_type not null default 'strength',
  level public.exercise_level default 'intermediate',
  mechanics text,
  description text check (description is null or char_length(description) <= 200),
  image_url text,
  video_url text,
  tips text[] not null default '{}',
  default_sets integer not null default 4 check (default_sets between 1 and 20),
  default_reps_min integer check (default_reps_min is null or default_reps_min > 0),
  default_reps_max integer check (default_reps_max is null or default_reps_max > 0),
  default_weight_kg numeric(7,2) check (default_weight_kg is null or default_weight_kg >= 0),
  default_rest_seconds integer not null default 90 check (default_rest_seconds between 0 and 1800),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint exercises_owner_valid check (
    (is_system = true and user_id is null) or (is_system = false and user_id is not null)
  )
);

alter table public.exercises alter column user_id drop not null;
alter table public.exercises add column if not exists is_system boolean not null default false;
alter table public.exercises add column if not exists default_sets integer not null default 4;
alter table public.exercises add column if not exists default_reps_min integer;
alter table public.exercises add column if not exists default_reps_max integer;
alter table public.exercises add column if not exists default_weight_kg numeric(7,2);
alter table public.exercises add column if not exists default_rest_seconds integer not null default 90;

do $$ begin
  alter table public.exercises add constraint exercises_owner_valid check (
    (is_system = true and user_id is null) or (is_system = false and user_id is not null)
  );
exception when duplicate_object then null;
end $$;

do $$ begin
  alter table public.exercises add constraint exercises_default_sets_valid check (default_sets between 1 and 20);
exception when duplicate_object then null;
end $$;

do $$ begin
  alter table public.exercises add constraint exercises_default_reps_min_valid check (default_reps_min is null or default_reps_min > 0);
exception when duplicate_object then null;
end $$;

do $$ begin
  alter table public.exercises add constraint exercises_default_reps_max_valid check (default_reps_max is null or default_reps_max > 0);
exception when duplicate_object then null;
end $$;

do $$ begin
  alter table public.exercises add constraint exercises_default_weight_valid check (default_weight_kg is null or default_weight_kg >= 0);
exception when duplicate_object then null;
end $$;

do $$ begin
  alter table public.exercises add constraint exercises_default_rest_valid check (default_rest_seconds between 0 and 1800);
exception when duplicate_object then null;
end $$;

create table if not exists public.workouts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) >= 2),
  objective text,
  muscle_groups text[] not null default '{}',
  estimated_duration_minutes integer check (estimated_duration_minutes is null or estimated_duration_minutes between 1 and 600),
  days_of_week integer[] not null default '{}',
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint workouts_days_valid check (
    days_of_week <@ array[0,1,2,3,4,5,6]
  )
);

create table if not exists public.workout_exercises (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  workout_id uuid not null references public.workouts(id) on delete cascade,
  exercise_id uuid not null references public.exercises(id) on delete cascade,
  position integer not null check (position > 0),
  sets integer not null default 3 check (sets between 1 and 20),
  target_reps_min integer check (target_reps_min is null or target_reps_min > 0),
  target_reps_max integer check (target_reps_max is null or target_reps_max > 0),
  target_weight_kg numeric(7,2) check (target_weight_kg is null or target_weight_kg >= 0),
  rest_seconds integer not null default 90 check (rest_seconds between 0 and 1800),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workout_id, position)
);

create table if not exists public.workout_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  workout_id uuid references public.workouts(id) on delete set null,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  duration_seconds integer check (duration_seconds is null or duration_seconds >= 0),
  status public.session_status not null default 'in_progress',
  notes text,
  strava_activity_id text,
  strava_exported_at timestamptz,
  strava_export_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint workout_sessions_time_valid check (ended_at is null or ended_at >= started_at)
);

alter table public.workout_sessions add column if not exists strava_activity_id text;
alter table public.workout_sessions add column if not exists strava_exported_at timestamptz;
alter table public.workout_sessions add column if not exists strava_export_error text;

create table if not exists public.workout_session_sets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  session_id uuid not null references public.workout_sessions(id) on delete cascade,
  workout_exercise_id uuid references public.workout_exercises(id) on delete set null,
  exercise_id uuid not null references public.exercises(id) on delete cascade,
  set_number integer not null check (set_number > 0),
  set_type text not null default 'normal',
  weight_kg numeric(7,2) check (weight_kg is null or weight_kg >= 0),
  reps integer check (reps is null or reps >= 0),
  rest_seconds integer check (rest_seconds is null or rest_seconds >= 0),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.body_measurements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  measured_at date not null default current_date,
  weight_kg numeric(6,2) check (weight_kg is null or weight_kg between 20 and 400),
  body_fat_percent numeric(5,2) check (body_fat_percent is null or body_fat_percent between 0 and 80),
  muscle_mass_kg numeric(6,2) check (muscle_mass_kg is null or muscle_mass_kg between 0 and 200),
  neck_cm numeric(6,2) check (neck_cm is null or neck_cm between 0 and 100),
  chest_cm numeric(6,2) check (chest_cm is null or chest_cm between 0 and 250),
  waist_cm numeric(6,2) check (waist_cm is null or waist_cm between 0 and 250),
  hips_cm numeric(6,2) check (hips_cm is null or hips_cm between 0 and 250),
  arm_cm numeric(6,2) check (arm_cm is null or arm_cm between 0 and 100),
  thigh_cm numeric(6,2) check (thigh_cm is null or thigh_cm between 0 and 140),
  calf_cm numeric(6,2) check (calf_cm is null or calf_cm between 0 and 100),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.body_measurements add column if not exists neck_cm numeric(6,2);
alter table public.body_measurements add column if not exists calf_cm numeric(6,2);

create table if not exists public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) >= 2),
  goal_type public.goal_type not null,
  target_value numeric(10,2) not null check (target_value >= 0),
  current_value numeric(10,2) not null default 0 check (current_value >= 0),
  start_value numeric(10,2) not null default 0 check (start_value >= 0),
  unit text not null default 'kg',
  due_date date,
  status public.goal_status not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.user_settings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  weight_unit text not null default 'kg' check (weight_unit in ('kg', 'lb')),
  length_unit text not null default 'cm' check (length_unit in ('cm', 'in')),
  theme text not null default 'dark' check (theme in ('dark', 'light', 'system')),
  reminders_enabled boolean not null default true,
  notifications_enabled boolean not null default true,
  week_starts_on integer not null default 1 check (week_starts_on between 0 and 6),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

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

drop trigger if exists set_profiles_updated_at on public.profiles;
create trigger set_profiles_updated_at before update on public.profiles for each row execute function public.set_updated_at();

drop trigger if exists set_exercises_updated_at on public.exercises;
create trigger set_exercises_updated_at before update on public.exercises for each row execute function public.set_updated_at();

drop trigger if exists set_workouts_updated_at on public.workouts;
create trigger set_workouts_updated_at before update on public.workouts for each row execute function public.set_updated_at();

drop trigger if exists set_workout_exercises_updated_at on public.workout_exercises;
create trigger set_workout_exercises_updated_at before update on public.workout_exercises for each row execute function public.set_updated_at();

drop trigger if exists set_workout_sessions_updated_at on public.workout_sessions;
create trigger set_workout_sessions_updated_at before update on public.workout_sessions for each row execute function public.set_updated_at();

drop trigger if exists set_workout_session_sets_updated_at on public.workout_session_sets;
create trigger set_workout_session_sets_updated_at before update on public.workout_session_sets for each row execute function public.set_updated_at();

drop trigger if exists set_body_measurements_updated_at on public.body_measurements;
create trigger set_body_measurements_updated_at before update on public.body_measurements for each row execute function public.set_updated_at();

drop trigger if exists set_goals_updated_at on public.goals;
create trigger set_goals_updated_at before update on public.goals for each row execute function public.set_updated_at();

drop trigger if exists set_user_settings_updated_at on public.user_settings;
create trigger set_user_settings_updated_at before update on public.user_settings for each row execute function public.set_updated_at();

drop trigger if exists set_connected_accounts_updated_at on public.connected_accounts;
create trigger set_connected_accounts_updated_at before update on public.connected_accounts for each row execute function public.set_updated_at();

create index if not exists profiles_user_id_idx on public.profiles(user_id);
create index if not exists exercises_user_id_idx on public.exercises(user_id);
create index if not exists exercises_user_muscle_idx on public.exercises(user_id, primary_muscle);
create index if not exists exercises_system_muscle_idx on public.exercises(is_system, primary_muscle, name);
create index if not exists workouts_user_id_idx on public.workouts(user_id);
create index if not exists workout_exercises_workout_idx on public.workout_exercises(workout_id, position);
create index if not exists workout_exercises_user_idx on public.workout_exercises(user_id);
create index if not exists workout_sessions_user_started_idx on public.workout_sessions(user_id, started_at desc);
create index if not exists workout_sessions_strava_activity_idx on public.workout_sessions(strava_activity_id) where strava_activity_id is not null;
create index if not exists workout_session_sets_session_idx on public.workout_session_sets(session_id);
create index if not exists workout_session_sets_user_completed_idx on public.workout_session_sets(user_id, completed_at desc);
create index if not exists body_measurements_user_measured_idx on public.body_measurements(user_id, measured_at desc);
create index if not exists goals_user_status_idx on public.goals(user_id, status);
create index if not exists user_settings_user_id_idx on public.user_settings(user_id);
create index if not exists connected_accounts_user_provider_idx on public.connected_accounts(user_id, provider);

alter table public.profiles enable row level security;
alter table public.exercises enable row level security;
alter table public.workouts enable row level security;
alter table public.workout_exercises enable row level security;
alter table public.workout_sessions enable row level security;
alter table public.workout_session_sets enable row level security;
alter table public.body_measurements enable row level security;
alter table public.goals enable row level security;
alter table public.user_settings enable row level security;
alter table public.connected_accounts enable row level security;

drop policy if exists "profiles_select_own" on public.profiles;
drop policy if exists "profiles_insert_own" on public.profiles;
drop policy if exists "profiles_update_own" on public.profiles;
drop policy if exists "profiles_delete_own" on public.profiles;
drop policy if exists "exercises_select_own" on public.exercises;
drop policy if exists "exercises_insert_own" on public.exercises;
drop policy if exists "exercises_update_own" on public.exercises;
drop policy if exists "exercises_delete_own" on public.exercises;
drop policy if exists "workouts_select_own" on public.workouts;
drop policy if exists "workouts_insert_own" on public.workouts;
drop policy if exists "workouts_update_own" on public.workouts;
drop policy if exists "workouts_delete_own" on public.workouts;
drop policy if exists "workout_exercises_select_own" on public.workout_exercises;
drop policy if exists "workout_exercises_insert_own" on public.workout_exercises;
drop policy if exists "workout_exercises_update_own" on public.workout_exercises;
drop policy if exists "workout_exercises_delete_own" on public.workout_exercises;
drop policy if exists "workout_sessions_select_own" on public.workout_sessions;
drop policy if exists "workout_sessions_insert_own" on public.workout_sessions;
drop policy if exists "workout_sessions_update_own" on public.workout_sessions;
drop policy if exists "workout_sessions_delete_own" on public.workout_sessions;
drop policy if exists "workout_session_sets_select_own" on public.workout_session_sets;
drop policy if exists "workout_session_sets_insert_own" on public.workout_session_sets;
drop policy if exists "workout_session_sets_update_own" on public.workout_session_sets;
drop policy if exists "workout_session_sets_delete_own" on public.workout_session_sets;
drop policy if exists "body_measurements_select_own" on public.body_measurements;
drop policy if exists "body_measurements_insert_own" on public.body_measurements;
drop policy if exists "body_measurements_update_own" on public.body_measurements;
drop policy if exists "body_measurements_delete_own" on public.body_measurements;
drop policy if exists "goals_select_own" on public.goals;
drop policy if exists "goals_insert_own" on public.goals;
drop policy if exists "goals_update_own" on public.goals;
drop policy if exists "goals_delete_own" on public.goals;
drop policy if exists "user_settings_select_own" on public.user_settings;
drop policy if exists "user_settings_insert_own" on public.user_settings;
drop policy if exists "user_settings_update_own" on public.user_settings;
drop policy if exists "user_settings_delete_own" on public.user_settings;
drop policy if exists "connected_accounts_select_own" on public.connected_accounts;
drop policy if exists "connected_accounts_insert_own" on public.connected_accounts;
drop policy if exists "connected_accounts_update_own" on public.connected_accounts;
drop policy if exists "connected_accounts_delete_own" on public.connected_accounts;

create policy "profiles_select_own" on public.profiles for select using (auth.uid() = user_id);
create policy "profiles_insert_own" on public.profiles for insert with check (auth.uid() = user_id);
create policy "profiles_update_own" on public.profiles for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "profiles_delete_own" on public.profiles for delete using (auth.uid() = user_id);

create policy "exercises_select_own" on public.exercises for select using (is_system = true or auth.uid() = user_id);
create policy "exercises_insert_own" on public.exercises for insert with check (is_system = false and auth.uid() = user_id);
create policy "exercises_update_own" on public.exercises for update using (is_system = false and auth.uid() = user_id) with check (is_system = false and auth.uid() = user_id);
create policy "exercises_delete_own" on public.exercises for delete using (is_system = false and auth.uid() = user_id);

create policy "workouts_select_own" on public.workouts for select using (auth.uid() = user_id);
create policy "workouts_insert_own" on public.workouts for insert with check (auth.uid() = user_id);
create policy "workouts_update_own" on public.workouts for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "workouts_delete_own" on public.workouts for delete using (auth.uid() = user_id);

create policy "workout_exercises_select_own" on public.workout_exercises for select using (auth.uid() = user_id);
create policy "workout_exercises_insert_own" on public.workout_exercises for insert with check (auth.uid() = user_id);
create policy "workout_exercises_update_own" on public.workout_exercises for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "workout_exercises_delete_own" on public.workout_exercises for delete using (auth.uid() = user_id);

create policy "workout_sessions_select_own" on public.workout_sessions for select using (auth.uid() = user_id);
create policy "workout_sessions_insert_own" on public.workout_sessions for insert with check (auth.uid() = user_id);
create policy "workout_sessions_update_own" on public.workout_sessions for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "workout_sessions_delete_own" on public.workout_sessions for delete using (auth.uid() = user_id);

create policy "workout_session_sets_select_own" on public.workout_session_sets for select using (auth.uid() = user_id);
create policy "workout_session_sets_insert_own" on public.workout_session_sets for insert with check (auth.uid() = user_id);
create policy "workout_session_sets_update_own" on public.workout_session_sets for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "workout_session_sets_delete_own" on public.workout_session_sets for delete using (auth.uid() = user_id);

create policy "body_measurements_select_own" on public.body_measurements for select using (auth.uid() = user_id);
create policy "body_measurements_insert_own" on public.body_measurements for insert with check (auth.uid() = user_id);
create policy "body_measurements_update_own" on public.body_measurements for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "body_measurements_delete_own" on public.body_measurements for delete using (auth.uid() = user_id);

create policy "goals_select_own" on public.goals for select using (auth.uid() = user_id);
create policy "goals_insert_own" on public.goals for insert with check (auth.uid() = user_id);
create policy "goals_update_own" on public.goals for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "goals_delete_own" on public.goals for delete using (auth.uid() = user_id);

create policy "user_settings_select_own" on public.user_settings for select using (auth.uid() = user_id);
create policy "user_settings_insert_own" on public.user_settings for insert with check (auth.uid() = user_id);
create policy "user_settings_update_own" on public.user_settings for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "user_settings_delete_own" on public.user_settings for delete using (auth.uid() = user_id);

create policy "connected_accounts_select_own" on public.connected_accounts for select using (auth.uid() = user_id);
create policy "connected_accounts_insert_own" on public.connected_accounts for insert with check (auth.uid() = user_id);
create policy "connected_accounts_update_own" on public.connected_accounts for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "connected_accounts_delete_own" on public.connected_accounts for delete using (auth.uid() = user_id);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (user_id, full_name, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1), 'Atleta Hypertro'),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (user_id) do nothing;

  insert into public.user_settings (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'avatars',
  'avatars',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "avatars_select_public" on storage.objects;
drop policy if exists "avatars_insert_own" on storage.objects;
drop policy if exists "avatars_update_own" on storage.objects;
drop policy if exists "avatars_delete_own" on storage.objects;

create policy "avatars_select_public" on storage.objects
for select
using (bucket_id = 'avatars');

create policy "avatars_insert_own" on storage.objects
for insert
with check (
  bucket_id = 'avatars'
  and auth.uid()::text = (storage.foldername(name))[1]
);

create policy "avatars_update_own" on storage.objects
for update
using (
  bucket_id = 'avatars'
  and auth.uid()::text = (storage.foldername(name))[1]
)
with check (
  bucket_id = 'avatars'
  and auth.uid()::text = (storage.foldername(name))[1]
);

create policy "avatars_delete_own" on storage.objects
for delete
using (
  bucket_id = 'avatars'
  and auth.uid()::text = (storage.foldername(name))[1]
);
