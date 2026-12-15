-- Minason Chat: owner-managed public member badges (separate from staff permissions).
-- Run once in the Supabase SQL Editor after the existing staff-role migrations.
-- Safe to re-run.

begin;

create table if not exists public.mwc_custom_roles (
  role_id uuid primary key default gen_random_uuid(),
  role_label text not null check (
    char_length(btrim(role_label)) between 1 and 16
    and role_label ~ '^[A-Za-z0-9][A-Za-z0-9 ._-]{0,15}$'
  ),
  role_color text not null default '#268fff'
    check (role_color ~ '^#[0-9a-f]{6}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists mwc_custom_roles_label_uq on public.mwc_custom_roles (lower(role_label));

create table if not exists public.mwc_custom_role_assignments (
  did text primary key check (did ~ '^[a-z0-9]{12,24}$'),
  role_id uuid not null references public.mwc_custom_roles(role_id) on delete cascade,
  display_name text not null default 'Guest' check (char_length(display_name) between 1 and 24),
  assigned_at timestamptz not null default now(),
  assigned_by text not null default 'OWNER'
);

alter table public.mwc_custom_roles enable row level security;
alter table public.mwc_custom_role_assignments enable row level security;
revoke all on table public.mwc_custom_roles from anon, authenticated;
revoke all on table public.mwc_custom_role_assignments from anon, authenticated;

create or replace function public.mwc_custom_roles_list(p_owner_proof text)
returns table (role_id uuid, role_label text, role_color text, created_at timestamptz)
language plpgsql stable security definer set search_path = public
as $$
begin
  if not public.mwc_is_owner(p_owner_proof) then raise exception 'Owner authorization required'; end if;
  return query select r.role_id, r.role_label, r.role_color, r.created_at
    from public.mwc_custom_roles r order by r.created_at, r.role_label;
end;
$$;
grant execute on function public.mwc_custom_roles_list(text) to anon, authenticated;

create or replace function public.mwc_custom_role_upsert(p_owner_proof text,p_role_id uuid,p_role_label text,p_role_color text)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  rid uuid;
  lbl text := btrim(coalesce(p_role_label, ''));
  col text := lower(btrim(coalesce(p_role_color, '#268fff')));
begin
  if not public.mwc_is_owner(p_owner_proof) then raise exception 'Owner authorization required'; end if;
  if char_length(lbl) not between 1 and 16 or lbl !~ '^[A-Za-z0-9][A-Za-z0-9 ._-]{0,15}$' then raise exception 'Invalid role name'; end if;
  if col !~ '^#[0-9a-f]{6}$' then raise exception 'Invalid role color'; end if;
  if p_role_id is null then
    insert into public.mwc_custom_roles (role_label,role_color) values (lbl,col) returning role_id into rid;
  else
    update public.mwc_custom_roles set role_label=lbl,role_color=col,updated_at=now()
      where role_id=p_role_id returning role_id into rid;
    if rid is null then raise exception 'Role not found'; end if;
  end if;
  return rid;
end;
$$;
grant execute on function public.mwc_custom_role_upsert(text,uuid,text,text) to anon, authenticated;

create or replace function public.mwc_custom_role_delete(p_owner_proof text,p_role_id uuid)
returns boolean
language plpgsql security definer set search_path = public
as $$
begin
  if not public.mwc_is_owner(p_owner_proof) then raise exception 'Owner authorization required'; end if;
  delete from public.mwc_custom_roles where role_id=p_role_id;
  if not found then raise exception 'Role not found'; end if;
  return true;
end;
$$;
grant execute on function public.mwc_custom_role_delete(text,uuid) to anon, authenticated;

create or replace function public.mwc_custom_role_assign(p_owner_proof text,p_did text,p_display_name text,p_role_id uuid)
returns boolean
language plpgsql security definer set search_path = public
as $$
declare nm text := btrim(coalesce(p_display_name,'Guest'));
begin
  if not public.mwc_is_owner(p_owner_proof) then raise exception 'Owner authorization required'; end if;
  if coalesce(p_did,'') !~ '^[a-z0-9]{12,24}$' then raise exception 'Invalid member identity'; end if;
  if char_length(nm) not between 1 and 24 then raise exception 'Invalid member name'; end if;
  if not exists(select 1 from public.mwc_custom_roles where role_id=p_role_id) then raise exception 'Role not found'; end if;
  insert into public.mwc_custom_role_assignments(did,role_id,display_name,assigned_by)
    values(p_did,p_role_id,nm,'OWNER')
    on conflict(did) do update set role_id=excluded.role_id,display_name=excluded.display_name,assigned_at=now(),assigned_by='OWNER';
  return true;
end;
$$;
grant execute on function public.mwc_custom_role_assign(text,text,text,uuid) to anon, authenticated;

create or replace function public.mwc_custom_role_unassign(p_owner_proof text,p_did text)
returns boolean
language plpgsql security definer set search_path = public
as $$
begin
  if not public.mwc_is_owner(p_owner_proof) then raise exception 'Owner authorization required'; end if;
  delete from public.mwc_custom_role_assignments where did=p_did and p_did ~ '^[a-z0-9]{12,24}$';
  return true;
end;
$$;
grant execute on function public.mwc_custom_role_unassign(text,text) to anon, authenticated;

create or replace function public.mwc_user_role_directory()
returns table(did text,role_id uuid,display_name text,role_label text,role_color text)
language sql stable security definer set search_path = public
as $$
  select a.did,a.role_id,a.display_name,r.role_label,r.role_color
  from public.mwc_custom_role_assignments a
  join public.mwc_custom_roles r on r.role_id=a.role_id
  order by a.assigned_at;
$$;
grant execute on function public.mwc_user_role_directory() to anon, authenticated;

notify pgrst, 'reload schema';
commit;
