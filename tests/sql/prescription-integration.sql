-- Disposable test DB only.
begin;
insert into auth.users(id,email) values('00000000-0000-4000-8000-000000000011','a@example.invalid'),('00000000-0000-4000-8000-000000000012','b@example.invalid');
insert into public.exercises(id,user_id,is_system,name,primary_muscle,exercise_type,image_url,video_url) values
('00000000-0000-4000-8000-000000000021',null,true,'Supino reto','Peito','strength','https://example.invalid/image','https://example.invalid/video'),
('00000000-0000-4000-8000-000000000022','00000000-0000-4000-8000-000000000011',false,'Elevação lateral','Ombros','functional',null,null),
('00000000-0000-4000-8000-000000000023','00000000-0000-4000-8000-000000000012',false,'Privado','Peito','strength',null,null);
set local role service_role;
do $$
declare a uuid:='00000000-0000-4000-8000-000000000011'; b uuid:='00000000-0000-4000-8000-000000000012'; p jsonb:='{"schema_version":"1.0","source":"chatgpt_prescription","prescription_id":"00000000-0000-4000-8000-000000000031","revision":1,"title":"Plano sintético","notes":null,"workouts":[{"name":"A","objective":"Força","days_of_week":[1],"estimated_duration_minutes":50,"notes":null,"exercises":[{"exercise_id":null,"exercise_name":"Supino reto","sets":4,"reps_min":8,"reps_max":10,"weight_kg":null,"rest_seconds":120,"notes":null},{"exercise_id":null,"exercise_name":"Elevação lateral","sets":3,"reps_min":12,"reps_max":15,"weight_kg":5.5,"rest_seconds":60,"notes":null}]}]}'::jsonb; inbox uuid; ids uuid[]; m jsonb:='[["00000000-0000-4000-8000-000000000021","00000000-0000-4000-8000-000000000022"]]'::jsonb;
p2 jsonb; new_id uuid; editrows jsonb; oldtime timestamptz; firstid uuid;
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
 select updated_at into oldtime from public.workouts where id=ids[1];
 select id into firstid from public.workout_exercises where workout_id=ids[1] and position=1;
 select jsonb_agg(jsonb_build_object('id',id,'sets',5,'reps_min',8,'reps_max',10,'weight_kg',null,'rest_seconds',120,'notes',null)) into editrows from public.workout_exercises where workout_id=ids[1];
 begin perform public.edit_chatgpt_workout_v1(b,ids[1],oldtime,editrows);raise exception 'foreign edit';exception when sqlstate '22023' then null;end;
 if not public.edit_chatgpt_workout_v1(a,ids[1],oldtime,editrows) then raise exception 'edit failed';end if;
 if not exists(select 1 from public.workout_exercises where id=firstid and sets=5 and workout_id=ids[1]) then raise exception 'row identity lost';end if;
 p2:=jsonb_set(p,'{prescription_id}','"00000000-0000-4000-8000-000000000032"');
 p2:=jsonb_set(p2,'{workouts,0,exercises,1,exercise_name}','"Dead Bug Sintético"');
 p2:=jsonb_set(p2,'{workouts,0,exercises,1,new_exercise}','{"exercise_type":"functional","primary_muscle":"Core","equipment":"Solo","mechanics":"Estabilidade","level":"beginner","description":"Teste"}');
 inbox:=public.receive_chatgpt_prescription_v1(a,p2);
 if exists(select 1 from public.exercises where name='Dead Bug Sintético') then raise exception 'created before approval';end if;
 begin perform public.approve_chatgpt_prescription_v1(a,inbox,'[["00000000-0000-4000-8000-000000000023","create"]]');raise exception 'foreign catalog';exception when sqlstate '22023' then null;end;
 ids:=public.approve_chatgpt_prescription_v1(a,inbox,'[["00000000-0000-4000-8000-000000000021","create"]]');
 select exercise_id into new_id from public.workout_exercises where workout_id=ids[1] and position=2;
 if not exists(select 1 from public.exercises where id=new_id and user_id=a and not is_system and exercise_type='functional' and video_url is null) then raise exception 'missing private creation';end if;
 if public.approve_chatgpt_prescription_v1(a,inbox,'[["00000000-0000-4000-8000-000000000021","create"]]')<>ids then raise exception 'create replay';end if;
 p2:=jsonb_set(p2,'{prescription_id}','"00000000-0000-4000-8000-000000000033"');
 inbox:=public.receive_chatgpt_prescription_v1(a,p2);
 ids:=public.approve_chatgpt_prescription_v1(a,inbox,'[["00000000-0000-4000-8000-000000000021","create"]]');
 if not exists(select 1 from public.workout_exercises where workout_id=ids[1] and position=2 and exercise_id=new_id) then raise exception 'duplicate exercise';end if;
 if has_function_privilege('authenticated','public.edit_chatgpt_workout_v1(uuid,uuid,timestamptz,jsonb)','EXECUTE') then raise exception 'exposed edit';end if;
 if has_table_privilege('authenticated','public.chatgpt_prescription_inbox','SELECT') or has_function_privilege('authenticated','public.approve_chatgpt_prescription_v1(uuid,uuid,jsonb)','EXECUTE') or has_function_privilege('anon','public.receive_chatgpt_prescription_v1(uuid,jsonb)','EXECUTE') then raise exception 'exposed inbox';end if;
end $$;
reset role;
rollback;
