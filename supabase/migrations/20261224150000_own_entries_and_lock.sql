-- Friends can only change what they entered themselves; admins can change
-- everything. The people on a list can lock it, so nobody else can get on it.

create function private.is_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles where id = (select auth.uid()) and is_admin
  );
$$;
revoke execute on function private.is_admin() from public, anon;
grant execute on function private.is_admin() to authenticated;

-- Lists ----------------------------------------------------------------------

alter table public.trips add column locked boolean not null default false;

-- Who entered the expense. For older expenses this is not known, so the person
-- who paid counts as the one who entered it.
alter table public.expenses
  add column created_by uuid references public.profiles (id) on delete set null;
update public.expenses set created_by = payer_id;
create index on public.expenses (created_by);

drop policy "Members can see expenses" on public.expenses;
create policy "Members and admins can see expenses" on public.expenses
  for select to authenticated
  using ((select private.is_admin()) or private.is_trip_member(trip_id));
drop policy "Members can see shares" on public.expense_shares;
create policy "Members and admins can see shares" on public.expense_shares
  for select to authenticated
  using ((select private.is_admin()) or private.is_trip_member(trip_id));

-- The app reads this as if it were a column of expenses.
create function public.can_edit(p_expense public.expenses)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce(p_expense.created_by = (select auth.uid()), false) or private.is_admin();
$$;

-- As before, but admins do not need to be on the list.
create or replace function private.require_member(p_trip_id uuid, p_must_be_open boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_trip public.trips;
begin
  select * into v_trip from public.trips where id = p_trip_id for update;
  if not found or not (private.is_trip_member(p_trip_id) or private.is_admin()) then
    raise exception 'You are not a member of this list.' using errcode = '42501';
  end if;
  if v_trip.deleted then
    raise exception 'This list is in the trash.' using errcode = 'P0001';
  end if;
  if p_must_be_open and v_trip.settled then
    raise exception 'This list is settled.' using errcode = 'P0001';
  end if;
end;
$$;

create function public.set_trip_locked(p_trip_id uuid, p_locked boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_member(p_trip_id, true);
  update public.trips set locked = p_locked where id = p_trip_id;
end;
$$;

-- As before, but refuses locked lists.
create or replace function public.join_trip(p_trip_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_trip public.trips;
begin
  if auth.uid() is null then
    raise exception 'Log in first.' using errcode = '42501';
  end if;
  select * into v_trip from public.trips where id = p_trip_id for update;
  if not found then
    raise exception 'This list does not exist.' using errcode = 'P0002';
  end if;
  if v_trip.deleted or v_trip.settled or v_trip.locked then
    raise exception 'This list is closed.' using errcode = 'P0001';
  end if;
  insert into public.trip_members (trip_id, user_id)
  values (p_trip_id, auth.uid())
  on conflict do nothing;
end;
$$;

-- As before, but nobody can be added to a locked list.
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
  if auth.uid() = any (p_remove_ids) then
    raise exception 'You cannot remove yourself.' using errcode = 'P0001';
  end if;
  if cardinality(p_add_ids) > 0
    and (select locked from public.trips where id = p_trip_id) then
    raise exception 'This list is locked.' using errcode = 'P0001';
  end if;
  update public.trips set name = btrim(p_name) where id = p_trip_id;
  delete from public.trip_members
  where trip_id = p_trip_id and user_id = any (p_remove_ids);
  insert into public.trip_members (trip_id, user_id)
  select p_trip_id, member_id from unnest(p_add_ids) as member_id
  on conflict do nothing;
end;
$$;

-- As before, but only the person who entered an expense, or an admin, can
-- change it.
create or replace function public.save_expense(
  p_expense_id uuid,
  p_trip_id uuid,
  p_payer_id uuid,
  p_cents integer,
  p_description text,
  p_expense_date date,
  p_shares jsonb
)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_expense public.expenses;
  v_expense_id uuid := p_expense_id;
begin
  perform private.require_member(p_trip_id, true);

  if p_cents is distinct from (
    select sum(share.cents) from jsonb_to_recordset(p_shares) as share (cents integer)
  ) then
    raise exception 'The shares do not add up to the amount.' using errcode = '23514';
  end if;

  if v_expense_id is null then
    insert into public.expenses (trip_id, payer_id, cents, description, expense_date, created_by)
    values (p_trip_id, p_payer_id, p_cents, btrim(p_description), p_expense_date, auth.uid())
    returning id into v_expense_id;
  else
    select * into v_expense from public.expenses
    where id = v_expense_id and trip_id = p_trip_id;
    if not found then
      raise exception 'This expense does not exist.' using errcode = 'P0002';
    end if;
    if not public.can_edit(v_expense) then
      raise exception 'Someone else entered this expense.' using errcode = '42501';
    end if;
    update public.expenses
    set payer_id = p_payer_id,
        cents = p_cents,
        description = btrim(p_description),
        expense_date = p_expense_date
    where id = v_expense_id;
    delete from public.expense_shares where expense_id = v_expense_id;
  end if;

  insert into public.expense_shares (expense_id, trip_id, user_id, times, cents)
  select v_expense_id, p_trip_id, share.user_id, share.times, share.cents
  from jsonb_to_recordset(p_shares) as share (user_id uuid, times integer, cents integer);
  return v_expense_id;
end;
$$;

create or replace function public.delete_expense(p_expense_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_expense public.expenses;
begin
  select * into v_expense from public.expenses where id = p_expense_id;
  perform private.require_member(v_expense.trip_id, true);
  if not public.can_edit(v_expense) then
    raise exception 'Someone else entered this expense.' using errcode = '42501';
  end if;
  delete from public.expenses where id = p_expense_id;
end;
$$;

-- Date polls -----------------------------------------------------------------

-- Everyone already answers only for themselves. The functions below let an
-- admin correct everything else.

create function private.require_admin()
returns void
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'Only an admin can do this.' using errcode = '42501';
  end if;
end;
$$;
revoke execute on function private.require_admin() from public, anon, authenticated;

create function public.answer_poll_for(
  p_poll_id uuid,
  p_day date,
  p_user_id uuid,
  p_available boolean
)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_admin();
  insert into public.poll_answers (poll_id, day, user_id, available)
  values (p_poll_id, p_day, p_user_id, p_available)
  on conflict (poll_id, day, user_id) do update set available = excluded.available;
end;
$$;

create function public.rename_poll(p_poll_id uuid, p_name text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_admin();
  update public.polls set name = btrim(p_name) where id = p_poll_id;
end;
$$;

-- Also deletes the answers for that day. The last date has to stay.
create function public.delete_poll_date(p_poll_id uuid, p_day date)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_admin();
  perform 1 from public.polls where id = p_poll_id for update;
  if not exists (
    select 1 from public.poll_dates where poll_id = p_poll_id and day <> p_day
  ) then
    raise exception 'A poll needs at least one date.' using errcode = 'P0001';
  end if;
  delete from public.poll_dates where poll_id = p_poll_id and day = p_day;
end;
$$;

create function public.delete_poll(p_poll_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_admin();
  delete from public.polls where id = p_poll_id;
end;
$$;

revoke execute on function
  public.can_edit(public.expenses),
  public.set_trip_locked(uuid, boolean),
  public.answer_poll_for(uuid, date, uuid, boolean),
  public.rename_poll(uuid, text),
  public.delete_poll_date(uuid, date),
  public.delete_poll(uuid)
from public, anon;
grant execute on function
  public.can_edit(public.expenses),
  public.set_trip_locked(uuid, boolean),
  public.answer_poll_for(uuid, date, uuid, boolean),
  public.rename_poll(uuid, text),
  public.delete_poll_date(uuid, date),
  public.delete_poll(uuid)
to authenticated;
