-- Keeps a record of every saved change to a list and its expenses, with one
-- line for each property that changed. Only the new value is kept, because an
-- earlier line has the old one.
--
-- The database writes the lines itself, whatever makes the change, and nobody
-- can write or change them. They are deleted together with the list, when the
-- trash is emptied.

create table public.trip_log (
  id bigint generated always as identity primary key,
  trip_id uuid not null references public.trips (id) on delete cascade,
  -- Empty for a change to the list itself. No reference, because the lines of a
  -- deleted expense stay.
  expense_id uuid,
  at timestamptz not null default now(),
  -- Who made the change. Empty for changes outside the app.
  user_id uuid references public.profiles (id) on delete set null,
  -- What happened. For a list: start, created, name, members, added, removed,
  -- locked, settled, deleted. For an expense: start, added, description, cents,
  -- payer, shares, date, deleted. "start" is what was there before this record.
  kind text not null,
  -- The new value. People are ids; shares are ids with how many times they count.
  value jsonb not null default 'null'
);
create index on public.trip_log (trip_id, id);
create index on public.trip_log (expense_id);
create index on public.trip_log (user_id);

alter table public.trip_log enable row level security;
revoke all on public.trip_log from anon, authenticated;
grant select on public.trip_log to authenticated;
create policy "Members and admins can see the log" on public.trip_log
  for select to authenticated
  using ((select private.is_admin()) or private.is_trip_member(trip_id));

create function private.log_change(p_trip_id uuid, p_expense_id uuid, p_kind text, p_value jsonb)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  -- While a list is being deleted for good, there is nothing left to write to.
  if exists (select 1 from public.trips where id = p_trip_id) then
    insert into public.trip_log (trip_id, expense_id, user_id, kind, value)
    values (
      p_trip_id,
      p_expense_id,
      (select id from public.profiles where id = auth.uid()),
      p_kind,
      coalesce(p_value, 'null')
    );
  end if;
end;
$$;

create function private.log_trip()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform private.log_change(new.id, null, 'created', to_jsonb(new.name));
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
create trigger log_trip after insert or update on public.trips
  for each row execute function private.log_trip();

-- One line for everyone who was added or removed in the same change.
create function private.log_members()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.log_change(
    trip_id,
    null,
    case
      when tg_op = 'DELETE' then 'removed'
      when exists (
        select 1 from public.trip_log as log
        where log.trip_id = changed.trip_id and log.kind = 'members'
      ) then 'added'
      else 'members'
    end,
    jsonb_agg(user_id)
  )
  from changed
  group by trip_id;
  return null;
end;
$$;
create trigger log_added_members after insert on public.trip_members
  referencing new table as changed
  for each statement execute function private.log_members();
create trigger log_removed_members after delete on public.trip_members
  referencing old table as changed
  for each statement execute function private.log_members();

create function private.log_expense()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    perform private.log_change(old.trip_id, old.id, 'deleted', to_jsonb(true));
    return null;
  end if;
  if tg_op = 'INSERT' then
    perform private.log_change(new.trip_id, new.id, 'added', to_jsonb(new.description));
  elsif new.description is distinct from old.description then
    perform private.log_change(new.trip_id, new.id, 'description', to_jsonb(new.description));
  end if;
  if tg_op = 'INSERT' or new.cents is distinct from old.cents then
    perform private.log_change(new.trip_id, new.id, 'cents', to_jsonb(new.cents));
  end if;
  if tg_op = 'INSERT' or new.payer_id is distinct from old.payer_id then
    perform private.log_change(new.trip_id, new.id, 'payer', to_jsonb(new.payer_id));
  end if;
  if tg_op = 'UPDATE' and new.expense_date is distinct from old.expense_date then
    perform private.log_change(new.trip_id, new.id, 'date', to_jsonb(new.expense_date));
  end if;
  return null;
end;
$$;
create trigger log_expense after insert or update or delete on public.expenses
  for each row execute function private.log_expense();

-- Every save writes all shares again, so this compares them with the last line.
create function private.log_shares()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.log_change(saved.trip_id, saved.expense_id, 'shares', saved.shares)
  from (
    select trip_id, expense_id, jsonb_object_agg(user_id, times) as shares
    from changed
    group by trip_id, expense_id
  ) as saved
  where saved.shares is distinct from (
    select log.value from public.trip_log as log
    where log.expense_id = saved.expense_id and log.kind = 'shares'
    order by log.id desc
    limit 1
  );
  return null;
end;
$$;
create trigger log_shares after insert on public.expense_shares
  referencing new table as changed
  for each statement execute function private.log_shares();

revoke execute on function
  private.log_change(uuid, uuid, text, jsonb),
  private.log_trip(),
  private.log_members(),
  private.log_expense(),
  private.log_shares()
from public, anon, authenticated;

-- What is there now, so the record of older lists has a beginning.
insert into public.trip_log (trip_id, kind, value)
select id, 'start', to_jsonb(name) from public.trips order by created_at;
insert into public.trip_log (trip_id, kind, value)
select trip_id, 'members', jsonb_agg(user_id) from public.trip_members group by trip_id;
insert into public.trip_log (trip_id, expense_id, kind, value)
select expense.trip_id, expense.id, line.kind, line.value
from public.expenses as expense
cross join lateral (
  values
    (1, 'start', to_jsonb(expense.description)),
    (2, 'cents', to_jsonb(expense.cents)),
    (3, 'payer', to_jsonb(expense.payer_id)),
    (4, 'shares', (
      select jsonb_object_agg(user_id, times) from public.expense_shares
      where expense_id = expense.id
    ))
) as line (position, kind, value)
where line.value is not null
order by expense.created_at, expense.id, line.position;
