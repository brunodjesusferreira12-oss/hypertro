-- Disposable test DB only.
begin;
insert into auth.users(id,email) values('00000000-0000-4000-8000-000000000011','a@example.invalid'),('00000000-0000-4000-8000-000000000012','b@example.invalid');
insert into public.exercises(id,user_id,is_system,name,primary_muscle,exercise_type,image_url,video_url) values
('00000000-0000-4000-8000-000000000021',null,true,'Supino reto','Peito','strength','https://example.invalid/image','https://example.invalid/video'),
('00000000-0000-4000-8000-000000000022','00000000-0000-4000-8000-000000000011',false,'Elevação lateral','Ombros','strength',null,null),
('00000000-0000-4000-8000-000000000023','00000000-0000-4000-8000-000000000012',false,'Privado','Peito','strength',null,null);
set local role service_role;
do $$
declare a uuid:='00000000-0000-4000-8000-000000000011'; b uuid:='00000000-0000-4000-8000-000000000012'; p jsonb:='{"schema_version":"1.0","source":"chatgpt_prescription","prescription_id":"00000000-0000-4000-8000-000000000031","revision":1,"title":"Plano sintético","notes":null,"workouts":[{"name":"A","objective":"Força","days_of_week":[1],"estimated_duration_minutes":50,"notes":null,"exercises":[{"exercise_id":null,"exercise_name":"Supino reto","sets":4,"reps_min":8,"reps_max":10,"weight_kg":null,"rest_seconds":120,"notes":null},{"exercise_id":null,"exercise_name":"Elevação lateral","sets":3,"reps_min":12,"reps_max":15,"weight_kg":5.5,"rest_seconds":60,"notes":null}]}]}'::jsonb; inbox uuid; ids uuid[]; m jsonb:='[["00000000-0000-4000-8000-000000000021","00000000-0000-4000-8000-000000000022"]]'::jsonb;
begin
 p:=jsonb_set(p,'{workouts,0,name}','"Treino A"');
 inbox:=public.receive_chatgpt_prescription_v1(a,p);
 if public.receive_chatgpt_prescription_v1(a,p)<>inbox then raise exception 'receipt duplicate';end if;
 if exists(select 1 from public.workouts where user_id=a) then raise exception 'import before approval';end if;
 begin perform public.receive_chatgpt_prescription_v1(a,jsonb_set(p,'{title}','"Changed"'));raise exception 'changed payload accepted';exception when sqlstate '22023' then null;end;
 begin perform public.approve_chatgpt_prescription_v1(b,inbox,m);raise exception 'foreign approval';exception when sqlstate '22023' then null;end;
 begin perform public.approve_chatgpt_prescription_v1(a,inbox,'[["00000000-0000-4000-8000-000000000021","00000000-0000-4000-8000-000000000023"]]');raise exception 'foreign exercise';exception when sqlstate '22023' then null;end;
 if exists(select 1 from public.workouts where user_id=a) then raise exception 'partial import';end if;
 ids:=public.approve_chatgpt_prescription_v1(a,inbox,m);
 if cardinality(ids)<>1 or public.approve_chatgpt_prescription_v1(a,inbox,m)<>ids then raise exception 'approval not idempotent';end if;
 if (select count(*) from public.workout_exercises where workout_id=ids[1])<>2 then raise exception 'exercise count';end if;
 if not exists(select 1 from public.workout_exercises we join public.exercises x on x.id=we.exercise_id where we.workout_id=ids[1] and we.position=1 and we.sets=4 and we.target_weight_kg is null and we.rest_seconds=120 and x.video_url='https://example.invalid/video') then raise exception 'original catalog media or prescription lost';end if;
 if not exists(select 1 from public.workout_exercises where workout_id=ids[1] and position=2 and sets=3 and target_weight_kg=5.5 and rest_seconds=60 and target_reps_min=12 and target_reps_max=15) then raise exception 'individual parameters lost';end if;
 if exists(select 1 from public.workouts where id=ids[1] and is_prescribed) then raise exception 'trainer flag polluted';end if;
 if has_table_privilege('authenticated','public.chatgpt_prescription_inbox','SELECT') or has_function_privilege('authenticated','public.approve_chatgpt_prescription_v1(uuid,uuid,jsonb)','EXECUTE') or has_function_privilege('anon','public.receive_chatgpt_prescription_v1(uuid,jsonb)','EXECUTE') then raise exception 'exposed inbox';end if;
end $$;
reset role;
rollback;
