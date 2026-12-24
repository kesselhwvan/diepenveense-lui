-- Only admins can move lists to the trash, put them back and delete them for good.

create or replace function public.can_delete(p_trip public.trips)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles where id = (select auth.uid()) and is_admin
  );
$$;

-- Deletes the given lists for good, with their people and expenses. Skips lists
-- that are not in the trash, such as one that was put back in the meantime.
create function public.erase_trips(p_trip_ids uuid[])
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_trip_ids uuid[];
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and is_admin) then
    raise exception 'Only an admin can empty the trash.' using errcode = '42501';
  end if;
  select array_agg(id) into v_trip_ids from (
    select id from public.trips where id = any (p_trip_ids) and deleted for update
  ) as locked;
  -- Expenses go first, because they refer to the people on the list.
  delete from public.expenses where trip_id = any (v_trip_ids);
  delete from public.trips where id = any (v_trip_ids);
end;
$$;

revoke execute on function public.erase_trips(uuid[]) from public, anon;
grant execute on function public.erase_trips(uuid[]) to authenticated;
