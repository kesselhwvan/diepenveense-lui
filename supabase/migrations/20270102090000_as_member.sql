-- An admin can use the app as a regular user, to see what the others see. The
-- app then sends a header with every request, and that request has no admin
-- rights. A header can only take rights away, so it does not matter who sends it.

create function private.as_member()
returns boolean
language sql stable set search_path = ''
as $$
  select coalesce(
    nullif(current_setting('request.headers', true), '')::json ->> 'x-as-member' = '1', false);
$$;
revoke execute on function private.as_member() from public, anon;
grant execute on function private.as_member() to authenticated;

create or replace function private.is_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select not private.as_member() and exists (
    select 1 from public.profiles where id = (select auth.uid()) and is_admin
  );
$$;

-- The owner can use every service, but as a regular user only those that are on.
create or replace function private.can_use(p_service text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce((
    select (is_owner and not private.as_member()) or (
      case p_service
        when 'expenses' then can_use_expenses
        when 'dates' then can_use_dates
      end
      and exists (select 1 from public.services where name = p_service and enabled)
    )
    from public.profiles where id = (select auth.uid())
  ), false);
$$;

-- These two looked at the profile themselves.
create or replace function public.can_delete(p_trip public.trips)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select private.is_admin();
$$;

create or replace function public.erase_trips(p_trip_ids uuid[])
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_trip_ids uuid[];
begin
  if not private.is_admin() then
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
