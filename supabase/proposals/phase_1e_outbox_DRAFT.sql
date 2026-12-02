-- DRAFT: staging only. No external transfer is performed by SQL.
begin;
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
commit;
