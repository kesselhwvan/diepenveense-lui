-- Expenses that were added without a connection. The app gives a new expense its
-- id, with version 0, and sends it until there is an answer. Sending it more than
-- once adds it once.
create or replace function public.save_expense(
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
  -- A new expense with the id that the app gave it. If the answer never reached
  -- the phone, the app sends it again. The log also knows deleted expenses. This goes
  -- first, because the list can be settled in the meantime.
  if p_version = 0 and exists (
    select 1 from public.trip_log
    where trip_id = p_trip_id and expense_id = p_expense_id and user_id = auth.uid() and kind = 'added'
  ) then
    return p_expense_id;
  end if;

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

  if v_expense_id is null or p_version = 0 then
    insert into public.expenses
      (id, trip_id, payer_id, cents, description, expense_date, in_percent, created_by)
    values (
      coalesce(v_expense_id, gen_random_uuid()), p_trip_id, p_payer_id, p_cents,
      btrim(p_description), p_expense_date, p_in_percent, auth.uid()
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
