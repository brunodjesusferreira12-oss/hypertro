-- RELEASE CANDIDATE A: test in an isolated database. No production approval implied.
-- Before any production run: verified off-site backup, no active training cutover,
-- production export disabled, lock timeout and independently reviewed deployment.
begin;
set local lock_timeout='5s';
set local statement_timeout='60s';
-- DRAFT: staging only. No backfill or deletion of historic records.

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

-- DRAFT: staging only. No external transfer is performed by SQL.

create table public.training_export_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  enabled boolean not null default false,
  history_requested boolean not null default false,
  consent_epoch uuid not null default gen_random_uuid(),
  consented_at timestamptz,
  revoked_at timestamptz
);
create table public.training_export_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  session_id uuid not null references public.training_session_snapshots(session_id) on delete cascade,
  revision integer not null default 1 check(revision>0),
  consent_epoch uuid not null,
  status text not null default 'pending' check(status in ('pending','processing','sent','failed','cancelled')),
  attempt_count integer not null default 0 check(attempt_count>=0),
  next_attempt_at timestamptz not null default now(),
  lease_id uuid, lease_until timestamptz,
  created_at timestamptz not null default now(), sent_at timestamptz,
  last_error text,
  unique(session_id,revision)
);
create index training_export_jobs_ready_idx on public.training_export_jobs(user_id,next_attempt_at,created_at)
  where status in ('pending','processing');
create table public.training_export_attempts (
  id bigint generated always as identity primary key,
  job_id uuid not null references public.training_export_jobs(id) on delete cascade,
  attempt integer not null,
  lease_id uuid not null unique,
  started_at timestamptz not null default now(), ended_at timestamptz,
  outcome text, error_code text
);
alter table public.training_export_settings enable row level security;
alter table public.training_export_jobs enable row level security;
alter table public.training_export_attempts enable row level security;
revoke all on public.training_export_settings,public.training_export_jobs,public.training_export_attempts from public,anon,authenticated;
grant select,insert,update on public.training_export_settings,public.training_export_jobs,public.training_export_attempts to service_role;
grant usage,select on sequence public.training_export_attempts_id_seq to service_role;

create function public.set_training_export_consent_v1(p_owner uuid,p_enabled boolean)
returns void language plpgsql security invoker set search_path='' as $$
declare v_old boolean;
begin
  if p_owner is null or p_enabled is null then raise exception 'invalid consent'; end if;
  insert into public.training_export_settings(user_id) values(p_owner) on conflict do nothing;
  select enabled into v_old from public.training_export_settings where user_id=p_owner for update;
  if v_old=p_enabled then return; end if;
  update public.training_export_settings set enabled=p_enabled,consent_epoch=gen_random_uuid(),
    consented_at=case when p_enabled then now() else consented_at end,
    revoked_at=case when p_enabled then null else now() end,
    history_requested=case when p_enabled then history_requested else false end where user_id=p_owner;
  if not p_enabled then
    -- Lock jobs before their attempts, matching finish/claim lock ordering.
    update public.training_export_jobs set status='cancelled',lease_id=null,lease_until=null,last_error='consent_revoked'
      where user_id=p_owner and status in ('pending','processing','failed');
    update public.training_export_attempts a set ended_at=now(),outcome='cancelled',error_code='consent_revoked'
      from public.training_export_jobs j where j.id=a.job_id and j.user_id=p_owner and j.status='cancelled' and a.ended_at is null;
  end if;
end $$;

create function public.enqueue_training_export_v1(p_owner uuid,p_session uuid)
returns boolean language plpgsql security invoker set search_path='' as $$
declare v_epoch uuid; v_count integer;
begin
  select consent_epoch into v_epoch from public.training_export_settings
    where user_id=p_owner and enabled for share;
  if not found then return false; end if;
  if not exists(select 1 from public.training_session_snapshots where session_id=p_session and user_id=p_owner) then return false; end if;
  insert into public.training_export_jobs(user_id,session_id,consent_epoch)
    values(p_owner,p_session,v_epoch) on conflict(session_id,revision) do nothing;
  get diagnostics v_count=row_count;
  return v_count=1;
end $$;

create function public.enqueue_training_history_v1(p_owner uuid,p_limit integer)
returns integer language plpgsql security invoker set search_path='' as $$
declare v_session uuid; v_count integer:=0; v_epoch uuid;
begin
  select consent_epoch into v_epoch from public.training_export_settings
    where user_id=p_owner and enabled for share;
  if not found then return 0; end if;
  for v_session in select s.id from public.workout_sessions s
    where s.user_id=p_owner and s.status='completed'
      and exists(select 1 from public.workout_session_sets ss where ss.session_id=s.id and ss.user_id=p_owner)
      and not exists(select 1 from public.workout_session_sets ss where ss.session_id=s.id and ss.user_id<>p_owner)
      and not exists(select 1 from public.training_export_jobs j where j.session_id=s.id and j.revision=1 and j.status<>'cancelled')
    order by s.started_at,s.id limit greatest(1,least(coalesce(p_limit,25),25))
  loop
    if public.capture_training_snapshot_v1(p_owner,v_session,true) then
      if public.enqueue_training_export_v1(p_owner,v_session) then v_count:=v_count+1;
      else
        update public.training_export_jobs set status='pending',attempt_count=0,consent_epoch=v_epoch,
          next_attempt_at=now(),lease_id=null,lease_until=null,last_error=null
          where user_id=p_owner and session_id=v_session and revision=1 and status='cancelled';
        if found then v_count:=v_count+1; end if;
      end if;
    end if;
  end loop;
  return v_count;
end $$;

create function public.retry_training_exports_v1(p_owner uuid)
returns integer language plpgsql security invoker set search_path='' as $$
declare v_epoch uuid; v_count integer;
begin
  select consent_epoch into v_epoch from public.training_export_settings where user_id=p_owner and enabled for share;
  if not found then return 0; end if;
  update public.training_export_jobs set status='pending',attempt_count=0,next_attempt_at=now(),
    lease_id=null,lease_until=null,last_error=null
  where user_id=p_owner and consent_epoch=v_epoch and status='failed';
  get diagnostics v_count=row_count; return v_count;
end $$;

create function public.claim_training_export_v1(p_owner uuid)
returns table(job_id uuid,session_id uuid,revision integer,lease_id uuid,attempt_count integer,payload jsonb)
language plpgsql security invoker set search_path='' as $$
declare v_epoch uuid; v_job public.training_export_jobs%rowtype; v_lease uuid:=gen_random_uuid();
begin
  select consent_epoch into v_epoch from public.training_export_settings where user_id=p_owner and enabled for share;
  if not found then return; end if;
  update public.training_export_jobs j set status='failed',last_error='lease_expired',lease_id=null,lease_until=null
    where j.user_id=p_owner and j.status='processing' and j.lease_until<now() and j.attempt_count>=7;
  select j.* into v_job from public.training_export_jobs j
    where j.user_id=p_owner and j.consent_epoch=v_epoch and j.attempt_count<7
      and ((j.status='pending' and j.next_attempt_at<=now()) or (j.status='processing' and j.lease_until<now()))
    order by j.next_attempt_at,j.created_at,j.id for update skip locked limit 1;
  if not found then return; end if;
  update public.training_export_attempts a set ended_at=now(),outcome='expired',error_code='lease_expired'
    where a.job_id=v_job.id and a.ended_at is null;
  update public.training_export_jobs j set status='processing',attempt_count=j.attempt_count+1,
    lease_id=v_lease,lease_until=now()+interval '90 seconds' where j.id=v_job.id;
  insert into public.training_export_attempts(job_id,attempt,lease_id) values(v_job.id,v_job.attempt_count+1,v_lease);
  return query select v_job.id,v_job.session_id,v_job.revision,v_lease,v_job.attempt_count+1,x.payload
    from public.training_session_snapshots x where x.session_id=v_job.session_id and x.user_id=p_owner;
end $$;

create function public.authorize_training_export_claim_v1(p_owner uuid,p_job uuid,p_lease uuid)
returns boolean language sql security invoker set search_path='' as $$
  select exists(select 1 from public.training_export_jobs j
    join public.training_export_settings s on s.user_id=j.user_id
    join public.training_session_snapshots x on x.session_id=j.session_id and x.user_id=j.user_id
    where j.id=p_job and j.user_id=p_owner and j.status='processing' and j.lease_id=p_lease
      and j.lease_until>now() and s.enabled and s.consent_epoch=j.consent_epoch)
$$;

create function public.finish_training_export_v1(p_owner uuid,p_job uuid,p_lease uuid,p_ok boolean,p_error text)
returns boolean language plpgsql security invoker set search_path='' as $$
declare v_attempt integer; v_error text; v_status text; v_delay integer;
begin
  select j.attempt_count into v_attempt from public.training_export_jobs j
    where j.id=p_job and j.user_id=p_owner and j.status='processing' and j.lease_id=p_lease for update;
  if not found then return false; end if;
  v_error:=case when p_ok then null when p_error in ('timeout','network','invalid_ack','http_error','invalid_payload','destination_conflict','authorization_changed') then p_error else 'network' end;
  v_status:=case when p_ok then 'sent' when v_attempt>=7 or v_error in ('invalid_payload','destination_conflict') then 'failed' else 'pending' end;
  v_delay:=(array[60,300,900,3600,21600,86400,86400])[least(v_attempt,7)];
  update public.training_export_jobs set status=v_status,last_error=v_error,lease_id=null,lease_until=null,
    sent_at=case when p_ok then now() else sent_at end,
    next_attempt_at=now()+make_interval(secs=>v_delay)
    where id=p_job and user_id=p_owner;
  update public.training_export_attempts set ended_at=now(),outcome=v_status,error_code=v_error where lease_id=p_lease and job_id=p_job;
  return true;
end $$;

revoke all on function public.set_training_export_consent_v1(uuid,boolean),public.enqueue_training_export_v1(uuid,uuid),
 public.enqueue_training_history_v1(uuid,integer),public.retry_training_exports_v1(uuid),
 public.claim_training_export_v1(uuid),public.authorize_training_export_claim_v1(uuid,uuid,uuid),
 public.finish_training_export_v1(uuid,uuid,uuid,boolean,text) from public,anon,authenticated;
grant execute on function public.set_training_export_consent_v1(uuid,boolean),public.enqueue_training_export_v1(uuid,uuid),
 public.enqueue_training_history_v1(uuid,integer),public.retry_training_exports_v1(uuid),
 public.claim_training_export_v1(uuid),public.authorize_training_export_claim_v1(uuid,uuid,uuid),
 public.finish_training_export_v1(uuid,uuid,uuid,boolean,text) to service_role;
create function public.training_export_status_v1(p_owner uuid)
returns table(enabled boolean,sent bigint,pending bigint,failed bigint,cancelled bigint,last_sync timestamptz,last_error text,history_requested boolean)
language sql security invoker set search_path='' as $$
  select coalesce((select s.enabled from public.training_export_settings s where s.user_id=p_owner),false),
    count(*) filter(where j.status='sent'),count(*) filter(where j.status in ('pending','processing')),
    count(*) filter(where j.status='failed'),count(*) filter(where j.status='cancelled'),
    max(j.sent_at),(select j2.last_error from public.training_export_jobs j2
      where j2.user_id=p_owner and j2.status in ('failed','pending') and j2.last_error is not null
      order by j2.created_at desc limit 1),
    coalesce((select s.history_requested from public.training_export_settings s where s.user_id=p_owner),false)
  from public.training_export_jobs j where j.user_id=p_owner
$$;
revoke all on function public.training_export_status_v1(uuid) from public,anon,authenticated;
grant execute on function public.training_export_status_v1(uuid) to service_role;
-- Explicit opt-in to ALL eligible historical sessions. The worker expands at
-- most one 25-session batch per invocation. Revocation clears the request.
create function public.request_training_history_v1(p_owner uuid)
returns boolean language plpgsql security invoker set search_path='' as $$
begin
  update public.training_export_settings set history_requested=true where user_id=p_owner and enabled;
  return found;
end $$;
create function public.fill_training_history_v1(p_owner uuid)
returns integer language plpgsql security invoker set search_path='' as $$
declare v_count integer;
begin
  perform 1 from public.training_export_settings where user_id=p_owner and enabled and history_requested for update;
  if not found then return 0; end if;
  v_count:=public.enqueue_training_history_v1(p_owner,25);
  if v_count<25 then update public.training_export_settings set history_requested=false where user_id=p_owner; end if;
  return v_count;
end $$;
revoke all on function public.request_training_history_v1(uuid),public.fill_training_history_v1(uuid) from public,anon,authenticated;
grant execute on function public.request_training_history_v1(uuid),public.fill_training_history_v1(uuid) to service_role;

-- DRAFT: only for an isolated staging database matching current production schema.
-- Apply 1D and 1E proposals before this file in isolated staging.
-- Do NOT run on production. Coordinate application release with privilege changes.
-- Existing sessions remain untouched; NULL key is intentional for legacy rows.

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


-- Preserve the currently deployed client's legacy writes but do not let it set
-- the new idempotency fields. Session-set permissions are unchanged in phase A.
revoke insert,update on public.workout_sessions from public,anon,authenticated;
grant insert(id,user_id,workout_id,started_at,ended_at,duration_seconds,status,notes,strava_activity_id,strava_exported_at,strava_export_error,created_at,updated_at),update(id,user_id,workout_id,started_at,ended_at,duration_seconds,status,notes,strava_activity_id,strava_exported_at,strava_export_error,created_at,updated_at) on public.workout_sessions to authenticated;
grant select,insert,update on public.workout_sessions,public.workout_session_sets to service_role;
do $$ begin
 if not has_column_privilege('authenticated','public.workout_sessions','user_id','INSERT')
 or not has_column_privilege('authenticated','public.workout_sessions','started_at','INSERT')
 or has_column_privilege('authenticated','public.workout_sessions','completion_request_id','INSERT')
 or has_column_privilege('authenticated','public.workout_sessions','completion_request_hash','UPDATE')
 or has_function_privilege('authenticated','public.complete_workout_session_v1(uuid,uuid,uuid,timestamptz,timestamptz,integer,jsonb,boolean)','EXECUTE')
 or not has_function_privilege('service_role','public.complete_workout_session_v1(uuid,uuid,uuid,timestamptz,timestamptz,integer,jsonb,boolean)','EXECUTE')
 or has_table_privilege('authenticated','public.training_export_jobs','SELECT') then
 raise exception 'transitional grants are not safe';
 end if;
end $$;
commit;
