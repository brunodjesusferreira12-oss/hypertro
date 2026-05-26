-- Hypertro Strava workout export support
-- Execute this in Supabase SQL Editor if your project was created before this feature.

alter table public.workout_sessions add column if not exists strava_activity_id text;
alter table public.workout_sessions add column if not exists strava_exported_at timestamptz;
alter table public.workout_sessions add column if not exists strava_export_error text;

create index if not exists workout_sessions_strava_activity_idx
on public.workout_sessions(strava_activity_id)
where strava_activity_id is not null;
