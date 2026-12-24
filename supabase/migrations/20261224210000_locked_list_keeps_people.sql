-- While a list is locked, nobody can be added and nobody can be removed or
-- leave. This also counts for admins, who can unlock the list first.

-- As before, but the lock now also refuses removing people.
create or replace function public.update_trip(
  p_trip_id uuid,
  p_name text,
  p_add_ids uuid[],
  p_remove_ids uuid[]
)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_member(p_trip_id, true);
  if (cardinality(p_add_ids) > 0 or cardinality(p_remove_ids) > 0)
    and (select locked from public.trips where id = p_trip_id) then
    raise exception 'This list is locked.' using errcode = 'P0001';
  end if;
  -- This also makes two changes to the same list wait for each other.
  update public.trips set name = btrim(p_name) where id = p_trip_id;
  delete from public.trip_members
  where trip_id = p_trip_id and user_id = any (p_remove_ids);
  insert into public.trip_members (trip_id, user_id)
  select p_trip_id, member_id from unnest(p_add_ids) as member_id
  on conflict do nothing;
  if not exists (select 1 from public.trip_members where trip_id = p_trip_id) then
    raise exception 'A list needs at least one person.' using errcode = 'P0001';
  end if;
end;
$$;
