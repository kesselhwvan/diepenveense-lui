-- An admin can make a list for others, without being on it.

-- As before, but only someone who is not an admin is always put on the list.
create or replace function public.create_trip(p_name text, p_member_ids uuid[])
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
  insert into public.trips (name, created_by)
  values (btrim(p_name), v_user_id)
  returning id into v_trip_id;

  insert into public.trip_members (trip_id, user_id)
  select v_trip_id, member_id
  from unnest(v_member_ids) as member_id
  on conflict do nothing;
  return v_trip_id;
end;
$$;
