-- An expense can also be divided by percentage. `times` then has hundredths of
-- a percent, so 33.34% is 3334, and all shares together are exactly 10000.
alter table public.expenses add column in_percent boolean not null default false;
alter table public.expense_shares
  drop constraint expense_shares_times_check,
  add constraint expense_shares_times_check check (times between 1 and 10000);

-- As before, with the percentages. The default keeps older versions of the app
-- working until they have been updated.
drop function public.save_expense(uuid, uuid, uuid, integer, text, date, jsonb);
create function public.save_expense(
  p_expense_id uuid,
  p_trip_id uuid,
  p_payer_id uuid,
  p_cents integer,
  p_description text,
  p_expense_date date,
  p_shares jsonb,
  p_in_percent boolean default false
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
    update public.expenses
    set payer_id = p_payer_id,
        cents = p_cents,
        description = btrim(p_description),
        expense_date = p_expense_date,
        in_percent = p_in_percent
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
  public.save_expense(uuid, uuid, uuid, integer, text, date, jsonb, boolean)
from public, anon;
grant execute on function
  public.save_expense(uuid, uuid, uuid, integer, text, date, jsonb, boolean)
to authenticated;

-- As before, but percentages have their own kind of line: "percentages".
create or replace function private.log_shares()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.log_change(saved.trip_id, saved.expense_id, saved.kind, saved.shares)
  from (
    select
      changed.trip_id,
      changed.expense_id,
      case when expense.in_percent then 'percentages' else 'shares' end as kind,
      jsonb_object_agg(changed.user_id, changed.times) as shares
    from changed
    join public.expenses as expense on expense.id = changed.expense_id
    group by changed.trip_id, changed.expense_id, expense.in_percent
  ) as saved
  where jsonb_build_array(saved.kind, saved.shares) is distinct from (
    select jsonb_build_array(log.kind, log.value) from public.trip_log as log
    where log.expense_id = saved.expense_id and log.kind in ('shares', 'percentages')
    order by log.id desc
    limit 1
  );
  return null;
end;
$$;
