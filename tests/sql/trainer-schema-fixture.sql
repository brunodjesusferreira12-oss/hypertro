-- Minimal synthetic representation of the trainer-related columns observed in live schema.
-- Not a replacement for a complete production schema migration.
alter table public.workouts add column prescribed_by uuid references auth.users(id);
alter table public.workouts add column prescribed_to uuid references auth.users(id);
alter table public.workouts add column is_prescribed boolean not null default false;
create table public.trainer_student_connections(id uuid primary key default gen_random_uuid(),trainer_id uuid not null references auth.users(id),student_id uuid not null references auth.users(id),status text not null);
create table public.trainer_connection_permissions(connection_id uuid primary key references public.trainer_student_connections(id),can_prescribe_workouts boolean not null default false);
grant select,insert,update,delete on all tables in schema public to anon,authenticated,service_role;
grant usage,select on all sequences in schema public to service_role;
