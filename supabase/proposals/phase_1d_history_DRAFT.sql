-- DRAFT: staging only. No backfill or deletion of historic records.
begin;
alter table public.exercises add column archived_at timestamptz;
-- Keep exercise rows referenced by historic sets; app archives instead of deleting.
alter table public.workout_session_sets drop constraint workout_session_sets_exercise_id_fkey;
alter table public.workout_session_sets add constraint workout_session_sets_exercise_id_fkey
  foreign key(exercise_id) references public.exercises(id) on delete restrict;
create table public.training_session_snapshots (
  session_id uuid primary key references public.workout_sessions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  captured_at timestamptz not null default now(),
  payload jsonb not null
);
alter table public.training_session_snapshots enable row level security;
revoke all on public.training_session_snapshots from public,anon,authenticated;
grant select,insert on public.training_session_snapshots to service_role;
create index training_snapshot_owner_idx on public.training_session_snapshots(user_id);

create function public.capture_training_snapshot_v1(p_owner uuid,p_session uuid,p_legacy boolean)
returns boolean language plpgsql security invoker set search_path='' set timezone='UTC'
as $$
declare
  v_payload jsonb;
begin
  if exists(select 1 from public.training_session_snapshots x where x.session_id=p_session and x.user_id=p_owner) then
    return true;
  end if;
  select jsonb_build_object(
    'session_id',s.id,'started_at',s.started_at,'ended_at',s.ended_at,
    'duration_seconds',s.duration_seconds,'status',s.status,
    'snapshot_source',case when p_legacy then 'legacy_current_catalog' else 'captured_at_completion' end,
    'captured_at',statement_timestamp(),
    'workout',jsonb_build_object('id',s.workout_id,'name',w.name,'objective',w.objective,
      'muscle_groups',w.muscle_groups,
      'metadata_source',case when w.id is null then 'missing' when p_legacy then 'current_catalog_not_original' else 'captured_at_completion' end),
    'sets', (select jsonb_agg(jsonb_build_object(
      'id',ss.id,'occurrence_id',ss.workout_exercise_id,'exercise_id',ss.exercise_id,
      'position',we.position,'exercise_name',e.name,'primary_muscle',e.primary_muscle,
      'secondary_muscles',e.secondary_muscles,'equipment',e.equipment,'exercise_type',e.exercise_type,
      'target_sets',we.sets,'target_reps_min',we.target_reps_min,'target_reps_max',we.target_reps_max,
      'target_weight_kg',we.target_weight_kg,'prescribed_rest_seconds',we.rest_seconds,
      'set_number',ss.set_number,'set_type_raw',ss.set_type,'weight_kg',ss.weight_kg,
      'reps',ss.reps,'rest_seconds_recorded',ss.rest_seconds,'completed_at',ss.completed_at
    ) order by we.position nulls last,ss.workout_exercise_id nulls last,ss.exercise_id,ss.set_number,ss.id)
    from public.workout_session_sets ss
    left join public.workout_exercises we on we.id=ss.workout_exercise_id and we.user_id=p_owner
      and we.workout_id=s.workout_id and we.exercise_id=ss.exercise_id
    left join public.exercises e on e.id=ss.exercise_id
      and (e.is_system or e.user_id=p_owner or (w.is_prescribed and w.prescribed_by=e.user_id and we.id is not null))
    where ss.session_id=s.id and ss.user_id=p_owner)
  ) into v_payload
  from public.workout_sessions s left join public.workouts w on w.id=s.workout_id and w.user_id=p_owner
  where s.id=p_session and s.user_id=p_owner and s.status='completed'
    and exists(select 1 from public.workout_session_sets ss where ss.session_id=s.id and ss.user_id=p_owner)
    and not exists(select 1 from public.workout_session_sets ss where ss.session_id=s.id and ss.user_id<>p_owner);
  if v_payload is null then return false; end if;
  insert into public.training_session_snapshots(session_id,user_id,payload)
    values(p_session,p_owner,v_payload) on conflict(session_id) do nothing;
  return exists(select 1 from public.training_session_snapshots x where x.session_id=p_session and x.user_id=p_owner);
end $$;
revoke all on function public.capture_training_snapshot_v1(uuid,uuid,boolean) from public,anon,authenticated;
grant execute on function public.capture_training_snapshot_v1(uuid,uuid,boolean) to service_role;
commit;
