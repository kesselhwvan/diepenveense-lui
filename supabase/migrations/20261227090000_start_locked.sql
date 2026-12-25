-- A new list or date poll can be locked from the start, so nobody can join in
-- the moment between making and locking it. The default keeps older versions of
-- the app working until they have been updated.

drop function public.create_trip(text, uuid[]);
create function public.create_trip(
  p_name text,
  p_member_ids uuid[],
  p_locked boolean default false
)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_member_ids uuid[] := p_member_ids;
  v_trip_id uuid;
begin
  if v_user_id is null then
    raise exception 'Log in first.' using errcode = '42501';
  end if;
  if not private.is_admin() then
    v_member_ids := array_append(v_member_ids, v_user_id);
  end if;
  if coalesce(cardinality(v_member_ids), 0) = 0 then
    raise exception 'A list needs at least one person.' using errcode = 'P0001';
  end if;
  perform private.require_room_for_trip(v_user_id);
  insert into public.trips (name, created_by, locked)
  values (btrim(p_name), v_user_id, p_locked)
  returning id into v_trip_id;

  insert into public.trip_members (trip_id, user_id)
  select v_trip_id, member_id
  from unnest(v_member_ids) as member_id
  on conflict do nothing;
  return v_trip_id;
end;
$$;

drop function public.create_poll(text, date[], uuid[]);
create function public.create_poll(
  p_name text,
  p_days date[],
  p_member_ids uuid[] default '{}',
  p_locked boolean default false
)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_member_ids uuid[] := p_member_ids;
  v_poll_id uuid;
begin
  if v_user_id is null then
    raise exception 'Log in first.' using errcode = '42501';
  end if;
  if not private.is_admin() or coalesce(cardinality(v_member_ids), 0) = 0 then
    v_member_ids := array_append(v_member_ids, v_user_id);
  end if;
  insert into public.polls (name, created_by, locked)
  values (btrim(p_name), v_user_id, p_locked)
  returning id into v_poll_id;
  insert into public.poll_members (poll_id, user_id)
  select v_poll_id, member_id from unnest(v_member_ids) as member_id
  on conflict do nothing;
  perform public.add_poll_dates(v_poll_id, p_days);
  return v_poll_id;
end;
$$;

revoke execute on function
  public.create_trip(text, uuid[], boolean),
  public.create_poll(text, date[], uuid[], boolean)
from public, anon;
grant execute on function
  public.create_trip(text, uuid[], boolean),
  public.create_poll(text, date[], uuid[], boolean)
to authenticated;

-- As before, but also records that a new list is locked.
create or replace function private.log_trip()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform private.log_change(new.id, null, 'created', to_jsonb(new.name));
    if new.locked then
      perform private.log_change(new.id, null, 'locked', to_jsonb(true));
    end if;
    return null;
  end if;
  if new.name is distinct from old.name then
    perform private.log_change(new.id, null, 'name', to_jsonb(new.name));
  end if;
  if new.locked is distinct from old.locked then
    perform private.log_change(new.id, null, 'locked', to_jsonb(new.locked));
  end if;
  if new.settled is distinct from old.settled then
    perform private.log_change(new.id, null, 'settled', to_jsonb(new.settled));
  end if;
  if new.deleted is distinct from old.deleted then
    perform private.log_change(new.id, null, 'deleted', to_jsonb(new.deleted));
  end if;
  return null;
end;
$$;
