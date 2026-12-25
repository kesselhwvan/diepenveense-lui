-- Who made a list or date poll can move it to the trash while nobody has filled
-- in anything. After that, and to put it back, only an admin can.

-- As before, with the maker. The row stays locked until the end, so nobody can
-- add an expense in the meantime.
create or replace function public.set_trip_deleted(p_trip_id uuid, p_deleted boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_trip public.trips;
begin
  select * into v_trip from public.trips where id = p_trip_id for update;
  if not found or not (
    public.can_delete(v_trip)
    or (
      p_deleted
      and v_trip.created_by = (select auth.uid())
      and not exists (select 1 from public.expenses where trip_id = p_trip_id)
    )
  ) then
    raise exception 'You cannot delete this list.' using errcode = '42501';
  end if;
  if v_trip.deleted and not p_deleted and not v_trip.settled then
    perform private.require_room_for_trip(v_trip.created_by);
  end if;
  update public.trips set deleted = p_deleted where id = p_trip_id;
end;
$$;

create or replace function public.set_poll_deleted(p_poll_id uuid, p_deleted boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_poll public.polls;
begin
  select * into v_poll from public.polls where id = p_poll_id for update;
  if not found or not (
    private.is_admin()
    or (
      p_deleted
      and v_poll.created_by = (select auth.uid())
      and not exists (select 1 from public.poll_answers where poll_id = p_poll_id)
    )
  ) then
    raise exception 'You cannot delete this poll.' using errcode = '42501';
  end if;
  update public.polls set deleted = p_deleted where id = p_poll_id;
end;
$$;
