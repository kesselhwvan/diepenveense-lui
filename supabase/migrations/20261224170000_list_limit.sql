-- At most ten lists can be open at the same time. Settled lists and lists in
-- the trash do not count.

-- Keep this number in step with src/features/expenses/types.ts.
create function private.max_open_trips()
returns integer
language sql immutable set search_path = ''
as $$ select 10 $$;

-- Stops if there is no room for one more open list. Two people who do this at
-- the same moment wait for each other, so they cannot both take the last place.
create function private.require_room_for_trip()
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('open_trips'));
  if (select count(*) from public.trips where not settled and not deleted)
    >= private.max_open_trips() then
    raise exception 'There are too many open lists.' using errcode = 'DL001';
  end if;
end;
$$;
revoke execute on function private.max_open_trips(), private.require_room_for_trip()
from public, anon, authenticated;

-- The three functions below are the same as before, but check the limit.

create or replace function public.create_trip(p_name text, p_member_ids uuid[])
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_trip_id uuid;
begin
  if v_user_id is null then
    raise exception 'Log in first.' using errcode = '42501';
  end if;
  perform private.require_room_for_trip();
  insert into public.trips (name, created_by)
  values (btrim(p_name), v_user_id)
  returning id into v_trip_id;

  insert into public.trip_members (trip_id, user_id)
  select v_trip_id, member_id
  from unnest(array_append(p_member_ids, v_user_id)) as member_id
  on conflict do nothing;
  return v_trip_id;
end;
$$;

create or replace function public.set_trip_settled(p_trip_id uuid, p_settled boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_member(p_trip_id, false);
  if not p_settled and (select settled from public.trips where id = p_trip_id) then
    perform private.require_room_for_trip();
  end if;
  update public.trips set settled = p_settled where id = p_trip_id;
end;
$$;

create or replace function public.set_trip_deleted(p_trip_id uuid, p_deleted boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_trip public.trips;
begin
  select * into v_trip from public.trips where id = p_trip_id for update;
  if not found or not public.can_delete(v_trip) then
    raise exception 'You cannot delete this list.' using errcode = '42501';
  end if;
  if v_trip.deleted and not p_deleted and not v_trip.settled then
    perform private.require_room_for_trip();
  end if;
  update public.trips set deleted = p_deleted where id = p_trip_id;
end;
$$;
