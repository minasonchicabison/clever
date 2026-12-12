-- Fix the owner-only chat purge for SQL safety guards that require an explicit WHERE clause.
-- Apply after 20261212180000_mwc_owner_lock_purge.sql.

begin;

create or replace function public.mwc_owner_lock_purge_chat(p_token text, p_locked boolean)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  deleted_count integer := 0;
begin
  if p_locked is null then
    raise exception 'Lock state is required';
  end if;

  if not exists (
    select 1
      from public.mwc_sessions s
      join public.mwc_staff_accounts a using (username)
     where s.token = p_token
       and s.expires > now()
       and a.active
       and a.is_owner
  ) then
    raise exception 'OWNER session required';
  end if;

  update public.mwc_chat_control
     set is_locked = p_locked,
         changed_at = now()
   where id = 1;

  if not found then
    insert into public.mwc_chat_control (id, is_locked, changed_at)
    values (1, p_locked, now())
    on conflict (id) do update
      set is_locked = excluded.is_locked,
          changed_at = excluded.changed_at;
  end if;

  if p_locked then
    delete from public.mwc_chat_messages where true;
    get diagnostics deleted_count = row_count;
    update public.mwc_chat_maintenance
       set last_cleared_at = now()
     where id = 1;
  end if;

  return jsonb_build_object(
    'locked', p_locked,
    'deleted_public_messages', deleted_count
  );
end;
$$;

grant execute on function public.mwc_owner_lock_purge_chat(text, boolean) to anon, authenticated;

notify pgrst, 'reload schema';
commit;
