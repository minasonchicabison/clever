begin;
create table if not exists public.mwc_events(id bigint generated always as identity primary key, starts_at timestamptz not null, ends_at timestamptz not null);
create table if not exists public.mwc_event_scores(event_id bigint not null references public.mwc_events on delete cascade, uid uuid not null, name text not null, clicks int not null default 0, updated timestamptz not null default clock_timestamp(), primary key(event_id,uid));
alter table public.mwc_events enable row level security;
alter table public.mwc_event_scores enable row level security;
revoke all on public.mwc_events, public.mwc_event_scores from anon, authenticated;

create or replace function public.mwc_event_state(p_token text default null) returns jsonb
language plpgsql security definer set search_path=public as $$
declare e mwc_events; b jsonb := '[]'; n int := 0;
begin
 select * into e from mwc_events where ends_at > now() - interval '60 seconds' order by id desc limit 1;
 if found then
  select count(*) into n from mwc_event_scores where event_id=e.id;
  select coalesce(jsonb_agg(x),'[]') into b from (select name, clicks, coalesce(uid=auth.uid(),false) as me from mwc_event_scores where event_id=e.id and clicks>0 order by clicks desc, updated limit 10) x;
 end if;
 return jsonb_build_object('now',extract(epoch from clock_timestamp())*1000,'id',e.id,
  'start',extract(epoch from e.starts_at)*1000,'end',extract(epoch from e.ends_at)*1000,
  'board',b,'players',n,'owner',coalesce(public.mwc_is_owner(p_token),false));
end $$;

create or replace function public.mwc_event_start(p_token text) returns jsonb
language plpgsql security definer set search_path=public as $$
begin
 if not coalesce(public.mwc_is_owner(p_token),false) then raise exception 'Owner only'; end if;
 lock table mwc_events in exclusive mode;
 if exists(select 1 from mwc_events where ends_at > now() - interval '10 seconds') then raise exception 'An event is already running'; end if;
 insert into mwc_events(starts_at,ends_at) values(now()+interval '8 seconds', now()+interval '38 seconds');
 return public.mwc_event_state(p_token);
end $$;

create or replace function public.mwc_event_cancel(p_token text) returns void
language plpgsql security definer set search_path=public as $$
begin
 if not coalesce(public.mwc_is_owner(p_token),false) then raise exception 'Owner only'; end if;
 delete from mwc_events where ends_at > now();
end $$;

create or replace function public.mwc_event_tap(p_event bigint, p_name text, p_taps int) returns jsonb
language plpgsql security definer set search_path=public as $$
declare e mwc_events; cap int; nm text := left(btrim(coalesce(p_name,'')),24);
begin
 select * into e from mwc_events where id=p_event;
 if auth.uid() is null or not found or now()<e.starts_at or now()>e.ends_at+interval '2 seconds' then return public.mwc_event_state(); end if;
 cap := floor(extract(epoch from least(now(),e.ends_at)-e.starts_at)*15)+15;
 if nm='' or lower(nm) in ('sef','owner','admin') then nm := 'Guest'; end if;
 insert into public.mwc_event_scores(event_id,uid,name,clicks) values(e.id,auth.uid(),nm,least(greatest(p_taps,0),cap))
 on conflict(event_id,uid) do update set name=excluded.name, clicks=least(mwc_event_scores.clicks+greatest(p_taps,0),cap),
  updated=case when p_taps>0 then clock_timestamp() else mwc_event_scores.updated end;
 return public.mwc_event_state();
end $$;

grant execute on function public.mwc_event_state(text), public.mwc_event_start(text), public.mwc_event_cancel(text), public.mwc_event_tap(bigint,text,int) to anon, authenticated;
notify pgrst, 'reload schema';
commit;