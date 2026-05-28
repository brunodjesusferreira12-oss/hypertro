alter table public.profiles add column if not exists birth_date date;
alter table public.profiles add column if not exists sex text;
alter table public.profiles add column if not exists activity_level text;
alter table public.profiles add column if not exists primary_goal text;
alter table public.profiles add column if not exists goal_deadline_months integer;
alter table public.profiles add column if not exists onboarding_completed_at timestamptz;

do $$ begin
  alter table public.profiles add constraint profiles_sex_valid check (sex is null or sex in ('male', 'female', 'other'));
exception when duplicate_object then null;
end $$;

do $$ begin
  alter table public.profiles add constraint profiles_activity_level_valid check (
    activity_level is null or activity_level in ('sedentary', 'light', 'moderate', 'active', 'athlete')
  );
exception when duplicate_object then null;
end $$;

do $$ begin
  alter table public.profiles add constraint profiles_primary_goal_valid check (
    primary_goal is null or primary_goal in ('muscle_gain', 'fat_loss', 'performance', 'wellness', 'other')
  );
exception when duplicate_object then null;
end $$;

do $$ begin
  alter table public.profiles add constraint profiles_goal_deadline_valid check (
    goal_deadline_months is null or goal_deadline_months between 1 and 60
  );
exception when duplicate_object then null;
end $$;

alter table public.body_measurements add column if not exists neck_cm numeric(6,2);
alter table public.body_measurements add column if not exists calf_cm numeric(6,2);

do $$ begin
  alter table public.body_measurements add constraint body_measurements_neck_valid check (neck_cm is null or neck_cm between 0 and 100);
exception when duplicate_object then null;
end $$;

do $$ begin
  alter table public.body_measurements add constraint body_measurements_calf_valid check (calf_cm is null or calf_cm between 0 and 100);
exception when duplicate_object then null;
end $$;

update public.profiles
set onboarding_completed_at = coalesce(onboarding_completed_at, now())
where onboarding_completed_at is null;
