-- Everyone on a list can change and delete all of its expenses, not only the
-- ones they entered themselves. `save_expense` and `delete_expense` use this.
create or replace function public.can_edit(p_expense public.expenses)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select private.is_trip_member(p_expense.trip_id) or private.is_admin();
$$;
