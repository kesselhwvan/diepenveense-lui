-- Tells every open app that something changed, so it gets the latest data at
-- once, and stops people from overwriting each other's changes.

-- Changes at the same moment -------------------------------------------------

-- Goes up with every change. The app sends the version that someone started
-- from, and saving fails if there is a newer one.
alter table public.expenses add column version integer not null default 1;

drop function public.save_expense(uuid, uuid, uuid, integer, text, date, jsonb, boolean);
create function public.save_expense(
  p_expense_id uuid,
  p_trip_id uuid,
  p_payer_id uuid,
  p_cents integer,
  p_description text,
  p_expense_date date,
  p_shares jsonb,
  p_in_percent boolean default false,
  p_version integer default null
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

  if p_in_percent and 10000 is distinct from (
    select sum(share.times) from jsonb_to_recordset(p_shares) as share (times integer)
  ) then
    raise exception 'The percentages do not add up to 100.' using errcode = '23514';
  end if;

  if v_expense_id is null then
    insert into public.expenses
      (trip_id, payer_id, cents, description, expense_date, in_percent, created_by)
    values (
      p_trip_id, p_payer_id, p_cents, btrim(p_description), p_expense_date, p_in_percent, auth.uid()
    )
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
    -- Without a version, the app is older than this check.
    if p_version <> v_expense.version then
      raise exception 'Someone else changed this expense.' using errcode = 'DL002';
    end if;
    update public.expenses
    set payer_id = p_payer_id,
        cents = p_cents,
        description = btrim(p_description),
        expense_date = p_expense_date,
        in_percent = p_in_percent,
        version = version + 1
    where id = v_expense_id;
    delete from public.expense_shares where expense_id = v_expense_id;
  end if;

  insert into public.expense_shares (expense_id, trip_id, user_id, times, cents)
  select v_expense_id, p_trip_id, share.user_id, share.times, share.cents
  from jsonb_to_recordset(p_shares) as share (user_id uuid, times integer, cents integer);
  return v_expense_id;
end;
$$;
revoke execute on function
  public.save_expense(uuid, uuid, uuid, integer, text, date, jsonb, boolean, integer)
  from public, anon;
grant execute on function
  public.save_expense(uuid, uuid, uuid, integer, text, date, jsonb, boolean, integer)
  to authenticated;

-- An empty name now keeps the name. The app sends that if someone only changed
-- the people, so a new name from someone else stays.
create or replace function public.update_trip(
  p_trip_id uuid, p_name text, p_add_ids uuid[], p_remove_ids uuid[]
)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_member(p_trip_id, true);
  if (select locked from public.trips where id = p_trip_id) then
    raise exception 'This list is locked.' using errcode = 'P0001';
  end if;
  -- This also makes two changes to the same list wait for each other.
  update public.trips set name = coalesce(btrim(p_name), name) where id = p_trip_id;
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

create or replace function public.update_poll(
  p_poll_id uuid, p_name text, p_add_ids uuid[], p_remove_ids uuid[]
)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_poll_member(p_poll_id);
  if (select locked from public.polls where id = p_poll_id) then
    raise exception 'This poll is locked.' using errcode = 'P0001';
  end if;
  update public.polls set name = coalesce(btrim(p_name), name) where id = p_poll_id;
  delete from public.poll_members
  where poll_id = p_poll_id and user_id = any (p_remove_ids);
  insert into public.poll_members (poll_id, user_id)
  select p_poll_id, member_id from unnest(p_add_ids) as member_id
  on conflict do nothing;
  if not exists (select 1 from public.poll_members where poll_id = p_poll_id) then
    raise exception 'A poll needs at least one person.' using errcode = 'P0001';
  end if;
end;
$$;

-- The signal -----------------------------------------------------------------

-- Says only that something changed, not what. The app then asks for the data as
-- usual, so everyone still sees only what they are allowed to see.
create function private.tell_changed()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  -- Once for each change, which often touches several tables.
  if current_setting('private.told', true) = txid_current()::text then
    return null;
  end if;
  perform set_config('private.told', txid_current()::text, true);
  perform realtime.send('{}'::jsonb, 'changed', 'changes', true);
  return null;
exception when others then
  -- Without a signal, the app shows the change a little later. Saving must go on.
  return null;
end;
$$;

do $$
declare
  v_table text;
begin
  foreach v_table in array array[
    'profiles', 'services', 'trips', 'trip_members', 'expenses',
    'polls', 'poll_members', 'poll_dates', 'poll_answers'
  ] loop
    execute format(
      'create trigger tell_changed after insert or update or delete on public.%I
       for each statement execute function private.tell_changed()', v_table);
  end loop;
end;
$$;

-- Only someone who is logged in can listen, and nobody can send.
create policy "Hear that something changed" on realtime.messages
  for select to authenticated
  using (extension = 'broadcast' and (select realtime.topic()) = 'changes');
