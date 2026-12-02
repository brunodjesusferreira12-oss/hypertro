-- DRAFT: only for an isolated staging database matching current production schema.
-- Apply 1D and 1E proposals before this file in isolated staging.
-- Do NOT run on production. Coordinate application release with privilege changes.
-- Existing sessions remain untouched; NULL key is intentional for legacy rows.
begin;
alter table public.workout_sessions add column completion_request_id uuid;
alter table public.workout_sessions add column completion_request_hash text;
create unique index workout_sessions_owner_completion_key
  on public.workout_sessions(user_id, completion_request_id);

create function public.complete_workout_session_v1(
  p_owner uuid, p_request_id uuid, p_workout_id uuid,
  p_started_at timestamptz, p_ended_at timestamptz,
  p_duration_seconds integer, p_sets jsonb, p_export_allowed boolean
) returns table(session_id uuid, created boolean)
language plpgsql security invoker set search_path = '' set timezone = 'UTC'
as $$
declare
  v_id uuid;
  v_old_hash text;
  v_hash text;
  v_workout record;
  v_set record;
  v_link record;
begin
  if p_owner is null or p_request_id is null or p_workout_id is null
    or p_started_at is null or p_ended_at is null
    or not pg_catalog.isfinite(p_started_at) or not pg_catalog.isfinite(p_ended_at)
    or p_ended_at < p_started_at or p_duration_seconds is null or p_duration_seconds < 0
    or pg_catalog.floor(extract(epoch from p_ended_at - p_started_at)) <> p_duration_seconds
    or p_sets is null or pg_catalog.jsonb_typeof(p_sets) <> 'array' then
    raise exception using errcode='22023', message='invalid completion payload';
  end if;
  if pg_catalog.jsonb_array_length(p_sets) not between 1 and 512 then
    raise exception using errcode='22023', message='invalid set count';
  end if;

  v_hash := pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(
    pg_catalog.jsonb_build_object('workout_id',p_workout_id,'started_at',p_started_at,
      'ended_at',p_ended_at,'duration_seconds',p_duration_seconds,'sets',p_sets)::text,
    'UTF8')),'hex');

  -- Serializes only the same owner + request; unique index is the final guard.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(
    p_owner::text || ':' || p_request_id::text, 0));
  select s.id,s.completion_request_hash into v_id,v_old_hash
  from public.workout_sessions s
  where s.user_id=p_owner and s.completion_request_id=p_request_id;
  if found then
    if v_old_hash is distinct from v_hash then
      raise exception using errcode='23505', message='completion request conflict';
    end if;
    return query select v_id,false;
    return;
  end if;

  select w.id,w.is_prescribed,w.prescribed_by,w.prescribed_to into v_workout
  from public.workouts w where w.id=p_workout_id and w.user_id=p_owner for share;
  if not found then
    raise exception using errcode='22023', message='invalid workout ownership';
  end if;

  -- Typed recordset rejects malformed UUIDs/numerics. Each set must refer to
  -- an actual occurrence belonging to this specific workout and owner.
  if exists (
    select 1 from pg_catalog.jsonb_to_recordset(p_sets)
      as t(workout_exercise_id uuid,set_number integer)
    group by t.workout_exercise_id,t.set_number having count(*)>1
  ) then
    raise exception using errcode='22023', message='duplicate set number';
  end if;

  for v_set in select * from pg_catalog.jsonb_to_recordset(p_sets) as t(
    workout_exercise_id uuid,exercise_id uuid,set_number integer,set_type text,
    weight_kg numeric,reps integer,rest_seconds integer
  ) order by t.workout_exercise_id,t.set_number loop
    if v_set.workout_exercise_id is null or v_set.exercise_id is null
      or v_set.set_number is null or v_set.set_number<1
      or v_set.set_type is null or length(trim(v_set.set_type)) not between 1 and 100
      or (v_set.weight_kg is not null and (v_set.weight_kg<0 or v_set.weight_kg>99999.99))
      or v_set.reps<0 or v_set.rest_seconds<0 then
      raise exception using errcode='22023', message='invalid set values';
    end if;
    select we.sets,e.is_system,e.user_id into v_link
    from public.workout_exercises we join public.exercises e on e.id=we.exercise_id
    where we.id=v_set.workout_exercise_id and we.workout_id=p_workout_id
      and we.user_id=p_owner and e.id=v_set.exercise_id
    for share of we,e;
    if not found or v_set.set_number>v_link.sets then
      raise exception using errcode='22023', message='invalid exercise occurrence';
    end if;
    -- Custom trainer exercise: require an active, permitted relationship.
    -- Trainer visibility alone must never authorize export. Full prescription
    -- provenance and revoked-connection handling are staging acceptance gates.
    if not v_link.is_system and v_link.user_id is distinct from p_owner then
      if not (
        v_workout.is_prescribed and v_workout.prescribed_to=p_owner
        and v_workout.prescribed_by=v_link.user_id
        and exists (select 1 from public.trainer_student_connections c
          join public.trainer_connection_permissions cp on cp.connection_id=c.id
          where c.trainer_id=v_link.user_id and c.student_id=p_owner
            and c.status='active' and cp.can_prescribe_workouts)
      ) is true then
        raise exception using errcode='22023', message='invalid exercise ownership';
      end if;
    end if;
  end loop;

  insert into public.workout_sessions
    (user_id,workout_id,started_at,ended_at,duration_seconds,status,
     completion_request_id,completion_request_hash)
  values (p_owner,p_workout_id,p_started_at,p_ended_at,p_duration_seconds,
    'completed',p_request_id,v_hash) returning id into v_id;

  insert into public.workout_session_sets
    (user_id,session_id,workout_exercise_id,exercise_id,set_number,set_type,
     weight_kg,reps,rest_seconds,completed_at)
  select p_owner,v_id,t.workout_exercise_id,t.exercise_id,t.set_number,t.set_type,
    t.weight_kg,t.reps,t.rest_seconds,pg_catalog.statement_timestamp()
  from pg_catalog.jsonb_to_recordset(p_sets) as t(
    workout_exercise_id uuid,exercise_id uuid,set_number integer,set_type text,
    weight_kg numeric,reps integer,rest_seconds integer);

  if not public.capture_training_snapshot_v1(p_owner,v_id,false) then
    raise exception using errcode='22023', message='snapshot capture failed';
  end if;
  if p_export_allowed is true then
    perform public.enqueue_training_export_v1(p_owner,v_id);
  end if;
  return query select v_id,true;
end $$;

revoke all on function public.complete_workout_session_v1(uuid,uuid,uuid,timestamptz,timestamptz,integer,jsonb,boolean)
  from public,anon,authenticated;
grant execute on function public.complete_workout_session_v1(uuid,uuid,uuid,timestamptz,timestamptz,integer,jsonb,boolean)
  to service_role;

-- Prevent client insertion outside the transaction. Session updates remain
-- available only for the existing Strava fields; series are immutable via API.
-- Existing DELETE grants are unchanged pending explicit history/erasure design.
revoke insert,update on public.workout_sessions,public.workout_session_sets from public,anon,authenticated;
grant update(strava_activity_id,strava_exported_at,strava_export_error)
  on public.workout_sessions to authenticated;
grant select,insert,update on public.workout_sessions,public.workout_session_sets to service_role;

do $$
begin
  if has_function_privilege('anon','public.complete_workout_session_v1(uuid,uuid,uuid,timestamptz,timestamptz,integer,jsonb,boolean)','EXECUTE')
    or has_function_privilege('authenticated','public.complete_workout_session_v1(uuid,uuid,uuid,timestamptz,timestamptz,integer,jsonb,boolean)','EXECUTE')
    or not has_function_privilege('service_role','public.complete_workout_session_v1(uuid,uuid,uuid,timestamptz,timestamptz,integer,jsonb,boolean)','EXECUTE')
    or has_any_column_privilege('authenticated','public.workout_sessions','INSERT')
    or has_any_column_privilege('authenticated','public.workout_session_sets','INSERT')
    or has_any_column_privilege('anon','public.workout_sessions','INSERT')
    or has_any_column_privilege('anon','public.workout_session_sets','INSERT')
    or has_column_privilege('authenticated','public.workout_sessions','completion_request_id','UPDATE')
    or has_column_privilege('authenticated','public.workout_sessions','completion_request_hash','UPDATE')
    or has_any_column_privilege('authenticated','public.workout_session_sets','UPDATE') then
    raise exception 'Unexpected effective grants; review ACL before applying';
  end if;
end $$;
commit;
