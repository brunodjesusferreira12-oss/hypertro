begin;
-- Restricted to approved imports. Updates existing rows, never recreates them.
create function public.edit_chatgpt_workout_v1(p_owner uuid,p_workout uuid,p_expected timestamptz,p_rows jsonb)
returns boolean language plpgsql security invoker set search_path='' as $$
declare w public.workouts%rowtype; r jsonb; n integer; v_id uuid; v_min integer; v_max integer; v_sets integer; v_rest integer; v_weight numeric; v_total integer:=0;
begin
 select * into w from public.workouts where id=p_workout and user_id=p_owner for update;
 if not found or w.is_prescribed or w.updated_at is distinct from p_expected or not exists(select 1 from public.chatgpt_prescription_inbox i where i.user_id=p_owner and i.state='imported' and p_workout=any(i.imported_workout_ids)) then raise exception using errcode='22023',message='workout unavailable or changed';end if;
 if jsonb_typeof(p_rows) is distinct from 'array' then raise exception using errcode='22023',message='invalid rows';end if;
 n:=jsonb_array_length(p_rows);
 if n not between 1 and 25 or n<>(select count(*) from public.workout_exercises where workout_id=p_workout and user_id=p_owner) or n<>(select count(distinct value->>'id') from jsonb_array_elements(p_rows)) then raise exception using errcode='22023',message='incomplete exercise list';end if;
 for r in select value from jsonb_array_elements(p_rows) loop
  if jsonb_typeof(r) is distinct from 'object' or (r-array['id','sets','reps_min','reps_max','weight_kg','rest_seconds','notes'])<>'{}'::jsonb or exists(select 1 from unnest(array['sets','reps_min','reps_max','rest_seconds']) k where jsonb_typeof(r->k) is distinct from 'number' or r->>k !~ '^[0-9]+$') or coalesce(jsonb_typeof(r->'weight_kg'),'missing') not in ('number','null') or coalesce(jsonb_typeof(r->'notes'),'missing') not in ('string','null') or char_length(r->>'notes')>1000 then raise exception using errcode='22023',message='invalid parameters';end if;
  v_id:=(r->>'id')::uuid;v_sets:=(r->>'sets')::integer;v_min:=(r->>'reps_min')::integer;v_max:=(r->>'reps_max')::integer;v_rest:=(r->>'rest_seconds')::integer;v_weight:=(r->>'weight_kg')::numeric;v_total:=v_total+v_sets;
  if v_sets not between 1 and 12 or v_min not between 1 and 100 or v_max not between v_min and 100 or v_rest not between 10 and 600 or v_weight not between 0 and 99999.99 or v_weight<>round(v_weight,2) or v_total>120 then raise exception using errcode='22023',message='invalid prescription values';end if;
  update public.workout_exercises set sets=v_sets,target_reps_min=v_min,target_reps_max=v_max,target_weight_kg=v_weight,rest_seconds=v_rest,notes=r->>'notes' where id=v_id and workout_id=p_workout and user_id=p_owner;
  if not found then raise exception using errcode='22023',message='invalid exercise row';end if;
 end loop;
 update public.workouts set updated_at=clock_timestamp() where id=p_workout and user_id=p_owner;
 return true;
end $$;
revoke all on function public.edit_chatgpt_workout_v1(uuid,uuid,timestamptz,jsonb) from public,anon,authenticated;
grant execute on function public.edit_chatgpt_workout_v1(uuid,uuid,timestamptz,jsonb) to service_role;
commit;
