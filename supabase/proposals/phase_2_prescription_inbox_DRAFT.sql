-- Candidate only: apply in isolated staging after CI. No production data changes.
begin;
set local lock_timeout='5s';
set local statement_timeout='60s';
create table public.chatgpt_prescription_inbox (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 prescription_id uuid not null,
 revision integer not null check(revision>0),
 payload jsonb not null,
 state text not null default 'pending' check(state in ('pending','imported','rejected')),
 received_at timestamptz not null default now(),
 decided_at timestamptz,
 imported_workout_ids uuid[],
 approved_exercise_ids jsonb,
 unique(user_id,prescription_id,revision),
 check((state='pending' and decided_at is null and imported_workout_ids is null and approved_exercise_ids is null)
 or (state='rejected' and decided_at is not null and imported_workout_ids is null and approved_exercise_ids is null)
 or (state='imported' and decided_at is not null and cardinality(imported_workout_ids)>0 and approved_exercise_ids is not null))
);
alter table public.chatgpt_prescription_inbox enable row level security;
revoke all on public.chatgpt_prescription_inbox from public,anon,authenticated;
grant select,insert,update on public.chatgpt_prescription_inbox to service_role;
create index chatgpt_prescription_owner_pending_idx on public.chatgpt_prescription_inbox(user_id,state,received_at);
create unique index chatgpt_prescription_import_once_idx on public.chatgpt_prescription_inbox(user_id,prescription_id) where state='imported';

-- Service-only ingress. The caller must authenticate and bind the configured pilot.
create function public.receive_chatgpt_prescription_v1(p_owner uuid,p_payload jsonb)
returns uuid language plpgsql security invoker set search_path='' as $$
declare v_id uuid; v_prescription uuid; v_revision integer; v_old jsonb; v_workouts jsonb; w jsonb; e jsonb; v_min integer; v_max integer; v_total integer;
begin
 if p_owner is null or p_payload is null or pg_column_size(p_payload)>131072
 or jsonb_typeof(p_payload) is distinct from 'object'
 or p_payload->>'source' is distinct from 'chatgpt_prescription'
 or p_payload->>'schema_version' is distinct from '1.0'
 or (p_payload - array['schema_version','source','prescription_id','revision','title','notes','workouts']) <> '{}'::jsonb
 or jsonb_typeof(p_payload->'revision') is distinct from 'number'
 or (p_payload->>'revision') !~ '^[1-9][0-9]*$'
 or jsonb_typeof(p_payload->'title') is distinct from 'string'
 or char_length(trim(p_payload->>'title')) not between 2 and 120
 then raise exception using errcode='22023',message='invalid prescription'; end if;
 v_prescription:=(p_payload->>'prescription_id')::uuid;
 v_revision:=(p_payload->>'revision')::integer;
 v_workouts:=p_payload->'workouts';
 if jsonb_typeof(v_workouts) is distinct from 'array' then raise exception using errcode='22023',message='invalid workouts'; end if;
 if jsonb_array_length(v_workouts) not between 1 and 7 then raise exception using errcode='22023',message='invalid workouts';end if;
 for w in select value from jsonb_array_elements(v_workouts) loop
  if jsonb_typeof(w) is distinct from 'object' or (w-array['name','objective','days_of_week','estimated_duration_minutes','notes','exercises'])<>'{}'::jsonb
  or jsonb_typeof(w->'name') is distinct from 'string' or char_length(trim(w->>'name')) not between 2 and 120
  or jsonb_typeof(w->'days_of_week') is distinct from 'array'
  or jsonb_typeof(w->'estimated_duration_minutes') is distinct from 'number'
  or (w->>'estimated_duration_minutes') !~ '^[0-9]+$'
  or (w->>'estimated_duration_minutes')::integer not between 10 and 300
  or jsonb_typeof(w->'exercises') is distinct from 'array' then raise exception using errcode='22023',message='invalid workout';end if;
  if jsonb_array_length(w->'days_of_week') not between 1 and 7 or jsonb_array_length(w->'exercises') not between 1 and 25
  or exists(select 1 from jsonb_array_elements(w->'days_of_week') d(value) where jsonb_typeof(d.value)<>'number' or d.value::text !~ '^[0-6]$')
  or (select count(distinct value) from jsonb_array_elements(w->'days_of_week'))<>jsonb_array_length(w->'days_of_week')
  then raise exception using errcode='22023',message='invalid schedule';end if;
  v_total:=0;
  for e in select value from jsonb_array_elements(w->'exercises') loop
   if jsonb_typeof(e) is distinct from 'object' or (e-array['exercise_id','exercise_name','sets','reps_min','reps_max','weight_kg','rest_seconds','notes'])<>'{}'::jsonb
   or jsonb_typeof(e->'exercise_name') is distinct from 'string' or char_length(trim(e->>'exercise_name')) not between 2 and 160
   or exists(select 1 from unnest(array['sets','reps_min','reps_max','rest_seconds']) k where jsonb_typeof(e->k) is distinct from 'number' or e->>k !~ '^[0-9]+$')
   or coalesce(jsonb_typeof(e->'weight_kg'),'missing') not in ('null','number') then raise exception using errcode='22023',message='invalid exercise';end if;
   v_min:=(e->>'reps_min')::integer;v_max:=(e->>'reps_max')::integer;
   if (e->>'sets')::integer not between 1 and 12 or v_min not between 1 and 100 or v_max not between v_min and 100
   or (e->>'rest_seconds')::integer not between 10 and 600
   or (e->>'weight_kg')::numeric not between 0 and 99999.99
   or (e->>'weight_kg')::numeric<>round((e->>'weight_kg')::numeric,2) then raise exception using errcode='22023',message='invalid exercise parameters';end if;
   v_total:=v_total+(e->>'sets')::integer;
  end loop;
  if v_total>120 then raise exception using errcode='22023',message='too many sets';end if;
 end loop;
 perform pg_advisory_xact_lock(hashtextextended(p_owner::text||':'||v_prescription::text,0));
 select id,payload into v_id,v_old from public.chatgpt_prescription_inbox where user_id=p_owner and prescription_id=v_prescription and revision=v_revision;
 if found then
  if v_old is distinct from p_payload then raise exception using errcode='22023',message='prescription revision conflict';end if;
  return v_id;
 end if;
 if exists(select 1 from public.chatgpt_prescription_inbox where user_id=p_owner and prescription_id=v_prescription and (state='imported' or revision>=v_revision)) then raise exception using errcode='22023',message='prescription already imported or stale revision';end if;
 insert into public.chatgpt_prescription_inbox(user_id,prescription_id,revision,payload) values(p_owner,v_prescription,v_revision,p_payload) returning id into v_id;
 return v_id;
end $$;

-- Approval mapping is supplied after review, as one array of catalog UUIDs per workout.
-- No modifications to existing workouts, exercises, media, or completed sessions.
create function public.approve_chatgpt_prescription_v1(p_owner uuid,p_inbox uuid,p_mapping jsonb)
returns uuid[] language plpgsql security invoker set search_path='' as $$
declare r public.chatgpt_prescription_inbox%rowtype; w jsonb; e jsonb; v_wid uuid; v_eid uuid; v_ids uuid[]:='{}'; v_groups text[]; v_days integer[]; i integer:=0; j integer; v_m jsonb;
begin
 select * into r from public.chatgpt_prescription_inbox where id=p_inbox and user_id=p_owner;
 if not found then raise exception using errcode='22023',message='prescription unavailable';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_owner::text||':'||r.prescription_id::text,0));
 select * into r from public.chatgpt_prescription_inbox where id=p_inbox and user_id=p_owner for update;
 if r.state='imported' then
  if r.approved_exercise_ids is distinct from p_mapping then raise exception using errcode='22023',message='approval mapping conflict';end if;
  return r.imported_workout_ids;
 end if;
 if r.state<>'pending' or exists(select 1 from public.chatgpt_prescription_inbox where user_id=p_owner and prescription_id=r.prescription_id and (state='imported' or revision>r.revision)) then raise exception using errcode='22023',message='prescription unavailable';end if;
 if jsonb_typeof(p_mapping) is distinct from 'array' or jsonb_array_length(p_mapping)<>jsonb_array_length(r.payload->'workouts') then raise exception using errcode='22023',message='invalid approval mapping';end if;
 for w in select value from jsonb_array_elements(r.payload->'workouts') loop
  v_m:=p_mapping->i;v_groups:='{}';j:=0;
  if jsonb_typeof(v_m) is distinct from 'array' or jsonb_array_length(v_m)<>jsonb_array_length(w->'exercises') then raise exception using errcode='22023',message='incomplete mapping';end if;
  for e in select value from jsonb_array_elements(w->'exercises') loop
   v_eid:=(v_m->>j)::uuid;
   if v_eid is null then raise exception using errcode='22023',message='unresolved exercise';end if;
   perform 1 from public.exercises x where x.id=v_eid and x.archived_at is null and x.exercise_type='strength' and ((x.is_system and x.user_id is null) or (not x.is_system and x.user_id=p_owner)) for share;
   if not found then raise exception using errcode='22023',message='exercise not permitted';end if;
   j:=j+1;
  end loop;
  select coalesce(array_agg(distinct x.primary_muscle order by x.primary_muscle),'{}') into v_groups from public.exercises x where x.id in(select value::uuid from jsonb_array_elements_text(v_m));
  select array_agg(value::integer) into v_days from jsonb_array_elements_text(w->'days_of_week');
  insert into public.workouts(user_id,name,objective,muscle_groups,estimated_duration_minutes,days_of_week,notes,is_prescribed)
  values(p_owner,w->>'name',w->>'objective',v_groups,(w->>'estimated_duration_minutes')::integer,v_days,w->>'notes',false) returning id into v_wid;
  v_ids:=array_append(v_ids,v_wid);j:=0;
  for e in select value from jsonb_array_elements(w->'exercises') loop
   insert into public.workout_exercises(user_id,workout_id,exercise_id,position,sets,target_reps_min,target_reps_max,target_weight_kg,rest_seconds,notes)
   values(p_owner,v_wid,(v_m->>j)::uuid,j+1,(e->>'sets')::integer,(e->>'reps_min')::integer,(e->>'reps_max')::integer,(e->>'weight_kg')::numeric,(e->>'rest_seconds')::integer,e->>'notes');
   j:=j+1;
  end loop;
  i:=i+1;
 end loop;
 update public.chatgpt_prescription_inbox set state='imported',decided_at=now(),imported_workout_ids=v_ids,approved_exercise_ids=p_mapping where id=r.id and user_id=p_owner;
 return v_ids;
end $$;
create function public.reject_chatgpt_prescription_v1(p_owner uuid,p_inbox uuid)
returns boolean language plpgsql security invoker set search_path='' as $$
begin
 update public.chatgpt_prescription_inbox set state='rejected',decided_at=now() where id=p_inbox and user_id=p_owner and state='pending';
 return found;
end $$;
revoke all on function public.receive_chatgpt_prescription_v1(uuid,jsonb),public.approve_chatgpt_prescription_v1(uuid,uuid,jsonb),public.reject_chatgpt_prescription_v1(uuid,uuid) from public,anon,authenticated;
grant execute on function public.receive_chatgpt_prescription_v1(uuid,jsonb),public.approve_chatgpt_prescription_v1(uuid,uuid,jsonb),public.reject_chatgpt_prescription_v1(uuid,uuid) to service_role;
commit;
