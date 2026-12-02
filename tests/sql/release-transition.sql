-- Disposable only; verify old-client compatibility and new metadata protection.
begin;
insert into auth.users(id,email) values('81000000-0000-4000-8000-000000000001','transition@example.invalid');
insert into public.workouts(id,user_id,name) values('82000000-0000-4000-8000-000000000001','81000000-0000-4000-8000-000000000001','transition workout');
insert into public.exercises(id,is_system,name,primary_muscle) values('83000000-0000-4000-8000-000000000001',true,'transition exercise','Back');
insert into public.workout_exercises(id,user_id,workout_id,exercise_id,position,sets) values('84000000-0000-4000-8000-000000000001','81000000-0000-4000-8000-000000000001','82000000-0000-4000-8000-000000000001','83000000-0000-4000-8000-000000000001',1,2);
set local role authenticated;
select set_config('request.jwt.claim.sub','81000000-0000-4000-8000-000000000001',true);
insert into public.workout_sessions(id,user_id,workout_id,started_at,ended_at,duration_seconds,status)
values('85000000-0000-4000-8000-000000000001','81000000-0000-4000-8000-000000000001','82000000-0000-4000-8000-000000000001','2026-01-01 10:00Z','2026-01-01 10:10Z',600,'completed');
insert into public.workout_session_sets(user_id,session_id,workout_exercise_id,exercise_id,set_number,set_type,reps)
values('81000000-0000-4000-8000-000000000001','85000000-0000-4000-8000-000000000001','84000000-0000-4000-8000-000000000001','83000000-0000-4000-8000-000000000001',1,'Normal',8);
do $$ begin
 if (select count(*) from public.workout_sessions where id='85000000-0000-4000-8000-000000000001')<>1 then raise exception 'old client insert did not survive';end if;
 begin
 update public.workout_sessions set completion_request_id='86000000-0000-4000-8000-000000000001' where id='85000000-0000-4000-8000-000000000001';
 raise exception 'legacy client modified idempotency field';exception when insufficient_privilege then null;end;
end $$;
reset role;
set local role service_role;
do $$ declare r record; begin
 select * into r from public.complete_workout_session_v1('81000000-0000-4000-8000-000000000001','86000000-0000-4000-8000-000000000001','82000000-0000-4000-8000-000000000001','2026-01-01 10:00Z','2026-01-01 10:10Z',600,'[{"workout_exercise_id":"84000000-0000-4000-8000-000000000001","exercise_id":"83000000-0000-4000-8000-000000000001","set_number":1,"set_type":"Normal","reps":8}]',false);
 if not r.created then raise exception 'new client completion failed';end if;
 if (select count(*) from public.training_export_jobs where session_id=r.session_id)<>0 then raise exception 'disabled export wrote queue';end if;
end $$;
reset role;
select 'legacy and new completion coexist in phase A' result;
rollback;
