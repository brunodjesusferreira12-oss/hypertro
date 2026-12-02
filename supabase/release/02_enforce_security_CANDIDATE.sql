-- RELEASE CANDIDATE B: only AFTER successful application cutover, authenticated
-- regression tests and verified backup. Do not run while old clients need writes.
begin;
set local lock_timeout='5s';
set local statement_timeout='60s';
-- DRAFT. Staging only. Coordinate with deployed server code; old clients break.

revoke all privileges on table public.connected_accounts from public, anon, authenticated;
grant select (provider, display_name, avatar_url, scopes, user_id, created_at)
  on public.connected_accounts to authenticated;
grant select, insert, update, delete on public.connected_accounts to service_role;
do $$
begin
  if has_column_privilege('authenticated','public.connected_accounts','access_token','SELECT')
    or has_column_privilege('authenticated','public.connected_accounts','refresh_token','SELECT')
    or has_column_privilege('authenticated','public.connected_accounts','provider_data','SELECT')
    or has_any_column_privilege('anon','public.connected_accounts','SELECT')
    or has_column_privilege('anon','public.connected_accounts','refresh_token','SELECT')
    or has_any_column_privilege('authenticated','public.connected_accounts','INSERT')
    or has_any_column_privilege('authenticated','public.connected_accounts','UPDATE')
    or has_table_privilege('authenticated','public.connected_accounts','DELETE')
    or has_any_column_privilege('anon','public.connected_accounts','INSERT')
    or has_any_column_privilege('anon','public.connected_accounts','UPDATE')
    or has_table_privilege('anon','public.connected_accounts','DELETE') then
    raise exception 'Unexpected inherited or column grant; review ACL before applying';
  end if;
end $$;

-- REVOKE table-level privileges alone does not revoke phase A column grants.
revoke insert(id,user_id,workout_id,started_at,ended_at,duration_seconds,status,notes,strava_activity_id,strava_exported_at,strava_export_error,created_at,updated_at),update(id,user_id,workout_id,started_at,ended_at,duration_seconds,status,notes,strava_activity_id,strava_exported_at,strava_export_error,created_at,updated_at) on public.workout_sessions from public,anon,authenticated;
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
