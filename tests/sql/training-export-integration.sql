-- Synthetic integration assertions, run after all four draft scripts.
insert into auth.users(id,email) values ('10000000-0000-4000-8000-000000000001','a@example.invalid'),('10000000-0000-4000-8000-000000000002','b@example.invalid');
insert into public.workouts(id,user_id,name) values
('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','Test A'),
('20000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000002','Test B');
insert into public.exercises(id,is_system,name,primary_muscle) values ('30000000-0000-4000-8000-000000000001',true,'Test exercise','Back');
insert into public.workout_exercises(id,user_id,workout_id,exercise_id,position,sets) values
('40000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001',1,2),
('40000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000002','30000000-0000-4000-8000-000000000001',1,2);

do $$
begin
 if has_column_privilege('authenticated','public.connected_accounts','access_token','SELECT') or
    has_column_privilege('anon','public.connected_accounts','refresh_token','SELECT') or
    has_any_column_privilege('authenticated','public.workout_sessions','INSERT') or
    has_table_privilege('authenticated','public.training_export_jobs','SELECT') or
    has_function_privilege('authenticated','public.claim_training_export_v1(uuid)','EXECUTE') then raise exception 'unexpected public access'; end if;
end $$;
alter table public.workout_session_sets add constraint fixture_forced_failure check(set_type <> 'FAIL_FIXTURE');
set role service_role;
do $$
declare
 a uuid:='10000000-0000-4000-8000-000000000001';
 b uuid:='10000000-0000-4000-8000-000000000002';
 w uuid:='20000000-0000-4000-8000-000000000001';
 req uuid:='50000000-0000-4000-8000-000000000001';
 req2 uuid:='50000000-0000-4000-8000-000000000002';
 payload jsonb:='[{"workout_exercise_id":"40000000-0000-4000-8000-000000000001","exercise_id":"30000000-0000-4000-8000-000000000001","set_number":1,"set_type":"Normal","weight_kg":0,"reps":8,"rest_seconds":90}]';
 r record; sid uuid; job record;
begin
 perform public.set_training_export_consent_v1(a,true);
 select * into r from public.complete_workout_session_v1(a,req,w,'2026-01-01 10:00Z','2026-01-01 10:10Z',600,payload,true);
 if not r.created then raise exception 'first completion not created'; end if; sid:=r.session_id;
 if (select count(*) from public.workout_session_sets where session_id=sid)<>1 then raise exception 'missing sets';end if;
 if (select count(*) from public.training_export_jobs where session_id=sid)<>1 then raise exception 'missing transactional outbox';end if;
 select * into r from public.complete_workout_session_v1(a,req,w,'2026-01-01 10:00Z','2026-01-01 10:10Z',600,payload,true);
 if r.created or r.session_id<>sid then raise exception 'replay not idempotent';end if;
 begin
   perform public.complete_workout_session_v1(a,req,w,'2026-01-01 10:00Z','2026-01-01 10:10Z',600,jsonb_set(payload,'{0,reps}','9'),true);
   raise exception 'conflicting request accepted';
 exception when unique_violation then null;end;
 begin
   perform public.complete_workout_session_v1(b,req,w,'2026-01-01 10:00Z','2026-01-01 10:10Z',600,payload,true);
   raise exception 'foreign workout accepted';
 exception when invalid_parameter_value then null;end;
 begin
   perform public.complete_workout_session_v1(a,req2,w,'2026-01-01 10:00Z','2026-01-01 10:10Z',600,payload||payload,true);
   raise exception 'duplicate sets accepted';
 exception when invalid_parameter_value then null;end;
 if (select count(*) from public.workout_sessions where user_id=a)<>1 then raise exception 'unexpected partial session';end if;
 -- Fixture forces an insert failure AFTER session insertion to prove rollback.
 begin
   perform public.complete_workout_session_v1(a,req2,w,'2026-01-01 10:00Z','2026-01-01 10:10Z',600,jsonb_set(payload,'{0,set_type}','"FAIL_FIXTURE"'),true);
   raise exception 'forced insert failure accepted';
 exception when check_violation then null;end;
 if (select count(*) from public.workout_sessions where user_id=a)<>1 then raise exception 'session not rolled back';end if;
 update public.workouts set name='Edited catalog' where id=w;
 if (select x.payload->'workout'->>'name' from public.training_session_snapshots x where session_id=sid)<>'Test A' then raise exception 'snapshot mutated';end if;
 if exists(select 1 from public.claim_training_export_v1(b)) then raise exception 'foreign job claim';end if;
 select * into job from public.claim_training_export_v1(a);
 if job.session_id<>sid or not public.authorize_training_export_claim_v1(a,job.job_id,job.lease_id) then raise exception 'claim failed';end if;
 if not public.finish_training_export_v1(a,job.job_id,job.lease_id,false,'network') then raise exception 'failed attempt not recorded';end if;
 if exists(select 1 from public.claim_training_export_v1(a)) then raise exception 'retry happened too early';end if;
 update public.training_export_jobs set next_attempt_at=now() where id=job.job_id;
 select * into job from public.claim_training_export_v1(a);
 perform public.set_training_export_consent_v1(a,false);
 if public.authorize_training_export_claim_v1(a,job.job_id,job.lease_id) or public.finish_training_export_v1(a,job.job_id,job.lease_id,true,null) then raise exception 'revoked lease accepted';end if;
 if exists(select 1 from public.claim_training_export_v1(a)) then raise exception 'revoked account claim';end if;
end $$;
reset role;
select 'synthetic database assertions passed' as result;
