-- DRAFT. Staging only. Coordinate with deployed server code; old clients break.
begin;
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
commit;
