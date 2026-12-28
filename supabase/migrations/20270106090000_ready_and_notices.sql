-- People sign off when all their expenses are on a list, and get a notice in
-- the app about what concerns them.

-- Signing off ----------------------------------------------------------------

alter table public.trip_members add column ready boolean not null default false;

-- Notices --------------------------------------------------------------------

create table public.notices (
  id bigint generated always as identity primary key,
  -- Who it is for.
  user_id uuid not null references public.profiles (id) on delete cascade,
  -- Who caused it.
  actor_id uuid references public.profiles (id) on delete set null,
  -- What it is about: one of these two.
  trip_id uuid references public.trips (id) on delete cascade,
  poll_id uuid references public.polls (id) on delete cascade,
  -- added: someone put you on it. ready: everyone has signed off.
  -- settled: the list is settled.
  kind text not null check (kind in ('added', 'ready', 'settled')),
  -- For "settled": what you get back, or owe if it is below zero.
  cents integer,
  at timestamptz not null default now(),
  seen boolean not null default false,
  check (num_nonnulls(trip_id, poll_id) = 1)
);
create index on public.notices (user_id, id);
create index on public.notices (actor_id);
create index on public.notices (trip_id);
create index on public.notices (poll_id);

alter table public.notices enable row level security;
revoke all on public.notices from anon, authenticated;
grant select on public.notices to authenticated;
create policy "Everyone sees their own notices" on public.notices
  for select to authenticated
  using (
    user_id = (select auth.uid())
    and (trip_id is null or (select private.can_use('expenses')))
    and (poll_id is null or (select private.can_use('dates')))
  );

-- Only up to the last one that was on the screen, because a new one can have
-- come in just now. Also clears what is older than two months.
create function public.see_notices(p_last_id bigint)
returns void
language sql security definer set search_path = ''
as $$
  delete from public.notices
  where user_id = auth.uid() and seen and at < now() - interval '60 days';
  update public.notices set seen = true
  where user_id = auth.uid() and id <= p_last_id and not seen;
$$;
revoke execute on function public.see_notices(bigint) from public, anon;
grant execute on function public.see_notices(bigint) to authenticated;

-- Tells the others once everyone has signed off, and takes that back if it is
-- no longer true.
create function private.notify_ready(p_trip_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.notices where trip_id = p_trip_id and kind = 'ready';
  if (select count(*) > 1 and bool_and(ready) from public.trip_members where trip_id = p_trip_id)
    and exists (select 1 from public.expenses where trip_id = p_trip_id)
  then
    insert into public.notices (user_id, actor_id, trip_id, kind)
    select user_id, auth.uid(), p_trip_id, 'ready' from public.trip_members
    where trip_id = p_trip_id and user_id is distinct from auth.uid();
  end if;
end;
$$;
revoke execute on function private.notify_ready(uuid) from public, anon, authenticated;

create function public.set_ready(p_trip_id uuid, p_ready boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_member(p_trip_id, true);
  update public.trip_members set ready = p_ready
  where trip_id = p_trip_id and user_id = auth.uid();
  if not found then
    raise exception 'You are not a member of this list.' using errcode = '42501';
  end if;
  perform private.notify_ready(p_trip_id);
end;
$$;
revoke execute on function public.set_ready(uuid, boolean) from public, anon;
grant execute on function public.set_ready(uuid, boolean) to authenticated;

-- Being added to a list or date poll, and leaving it.
create function private.notify_trip_members()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.notices (user_id, actor_id, trip_id, kind)
    select user_id, auth.uid(), trip_id, 'added' from changed where user_id <> auth.uid();
  else
    delete from public.notices as notice using changed
    where notice.trip_id = changed.trip_id and notice.user_id = changed.user_id;
  end if;
  -- While a list is being deleted for good, there is nothing left to tell.
  perform private.notify_ready(trip_id) from (select distinct trip_id from changed) as list
  where exists (select 1 from public.trips where id = trip_id);
  return null;
end;
$$;
create trigger notify_added after insert on public.trip_members
  referencing new table as changed
  for each statement execute function private.notify_trip_members();
create trigger notify_removed after delete on public.trip_members
  referencing old table as changed
  for each statement execute function private.notify_trip_members();

create function private.notify_poll_members()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.notices (user_id, actor_id, poll_id, kind)
    select user_id, auth.uid(), poll_id, 'added' from changed where user_id <> auth.uid();
  else
    delete from public.notices as notice using changed
    where notice.poll_id = changed.poll_id and notice.user_id = changed.user_id;
  end if;
  return null;
end;
$$;
create trigger notify_added after insert on public.poll_members
  referencing new table as changed
  for each statement execute function private.notify_poll_members();
create trigger notify_removed after delete on public.poll_members
  referencing old table as changed
  for each statement execute function private.notify_poll_members();

-- Settling, reopening and the trash.
create function private.notify_trip()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.deleted and not old.deleted then
    delete from public.notices where trip_id = new.id;
  elsif new.settled and not old.settled then
    delete from public.notices where trip_id = new.id and kind = 'ready';
    insert into public.notices (user_id, actor_id, trip_id, kind, cents)
    select
      member.user_id, auth.uid(), new.id, 'settled',
      coalesce((select sum(cents) from public.expenses
        where trip_id = new.id and payer_id = member.user_id), 0)
      - coalesce((select sum(cents) from public.expense_shares
        where trip_id = new.id and user_id = member.user_id), 0)
    from public.trip_members as member
    where member.trip_id = new.id and member.user_id is distinct from auth.uid();
  elsif old.settled and not new.settled then
    -- Open again, so everyone signs off again.
    delete from public.notices where trip_id = new.id and kind = 'settled';
    update public.trip_members set ready = false where trip_id = new.id and ready;
  end if;
  return null;
end;
$$;
create trigger notify after update on public.trips
  for each row execute function private.notify_trip();

create function private.notify_poll()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.notices where poll_id = new.id;
  return null;
end;
$$;
create trigger notify after update on public.polls
  for each row when (new.deleted and not old.deleted) execute function private.notify_poll();
