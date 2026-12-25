-- People can now choose the date of an expense, so the record of a new expense
-- has it too. As before otherwise.
create or replace function private.log_expense()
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
  if tg_op = 'INSERT' or new.expense_date is distinct from old.expense_date then
    perform private.log_change(new.trip_id, new.id, 'date', to_jsonb(new.expense_date));
  end if;
  return null;
end;
$$;
