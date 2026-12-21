begin;

create or replace function public.mwc_event_start(p_token text) returns jsonb
language plpgsql security definer set search_path=public as $$
begin
 if not coalesce(public.mwc_is_owner(p_token),false) then raise exception 'Owner only'; end if;
 lock table public.mwc_events in exclusive mode;
 if exists(select 1 from public.mwc_events where ends_at > now() - interval '10 seconds') then
  raise exception 'An event is already running';
 end if;
 insert into public.mwc_events(starts_at,ends_at)
 values(now()+interval '8 seconds', now()+interval '28 seconds');
 return public.mwc_event_state(p_token);
end $$;

create or replace function public.mwc_event_tap(p_event bigint, p_name text, p_taps int) returns jsonb
language plpgsql security definer set search_path=public as $$
declare
 e public.mwc_events;
 cap int;
 nm text := left(btrim(coalesce(p_name,'')),24);
begin
 select * into e from public.mwc_events where id=p_event;
 if auth.uid() is null or not found or now()<e.starts_at or now()>e.ends_at+interval '2 seconds' then
  return public.mwc_event_state();
 end if;
 cap := floor(extract(epoch from least(now(),e.ends_at)-e.starts_at)*15)+15;
 if nm='' then nm := 'Guest'; end if;
 insert into public.mwc_event_scores(event_id,uid,name,clicks)
 values(e.id,auth.uid(),nm,least(greatest(p_taps,0),cap))
 on conflict(event_id,uid) do update set
  name=excluded.name,
  clicks=least(mwc_event_scores.clicks+greatest(p_taps,0),cap),
  updated=case when p_taps>0 then clock_timestamp() else mwc_event_scores.updated end;
 return public.mwc_event_state();
end $$;

notify pgrst, 'reload schema';
commit;
