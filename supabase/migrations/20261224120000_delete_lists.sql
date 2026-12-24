-- Lists can be moved to the trash ("prullenbak") and put back.
--
-- Only the friend who made a list, or an admin, may do this. Nothing is really
-- deleted: the list keeps its people and expenses, but nobody can change it.

alter table public.trips add column deleted boolean not null default false;

-- Set this in the dashboard. Friends can only change their own display_name.
alter table public.profiles add column is_admin boolean not null default false;

-- The app reads this as if it were a column of trips.
create function public.can_delete(p_trip public.trips)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and (is_admin or id = p_trip.created_by)
  );
$$;

create function public.set_trip_deleted(p_trip_id uuid, p_deleted boolean)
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
  update public.trips set deleted = p_deleted where id = p_trip_id;
end;
$$;

revoke execute on function
  public.can_delete(public.trips),
  public.set_trip_deleted(uuid, boolean)
from public, anon;
grant execute on function
  public.can_delete(public.trips),
  public.set_trip_deleted(uuid, boolean)
to authenticated;

-- The two functions below are the same as before, but also refuse lists in the
-- trash.

create or replace function private.require_member(p_trip_id uuid, p_must_be_open boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_settled boolean;
  v_deleted boolean;
begin
  select settled, deleted into v_settled, v_deleted
  from public.trips where id = p_trip_id for update;
  if v_settled is null or not private.is_trip_member(p_trip_id) then
    raise exception 'You are not a member of this list.' using errcode = '42501';
  end if;
  if v_deleted then
    raise exception 'This list is in the trash.' using errcode = 'P0001';
  end if;
  if p_must_be_open and v_settled then
    raise exception 'This list is settled.' using errcode = 'P0001';
  end if;
end;
$$;

create or replace function public.join_trip(p_trip_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_settled boolean;
  v_deleted boolean;
begin
  if auth.uid() is null then
    raise exception 'Log in first.' using errcode = '42501';
  end if;
  select settled, deleted into v_settled, v_deleted
  from public.trips where id = p_trip_id for update;
  if v_settled is null then
    raise exception 'This list does not exist.' using errcode = 'P0002';
  end if;
  if v_deleted then
    raise exception 'This list is in the trash.' using errcode = 'P0001';
  end if;
  if v_settled then
    raise exception 'This list is settled.' using errcode = 'P0001';
  end if;
  insert into public.trip_members (trip_id, user_id)
  values (p_trip_id, auth.uid())
  on conflict do nothing;
end;
$$;
