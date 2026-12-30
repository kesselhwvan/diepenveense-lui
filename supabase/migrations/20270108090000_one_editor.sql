-- Only one person at a time can have an expense open to change it.

create table public.expense_editors (
  expense_id uuid primary key references public.expenses (id) on delete cascade,
  trip_id uuid not null references public.trips (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  -- The app moves this up while the expense is open, so a phone that is gone
  -- does not keep it.
  until timestamptz not null
);
create index on public.expense_editors (trip_id);
create index on public.expense_editors (user_id);

alter table public.expense_editors enable row level security;
revoke all on public.expense_editors from anon, authenticated;
grant select on public.expense_editors to authenticated;
create policy "Members and admins can see who is busy" on public.expense_editors
  for select to authenticated
  using (
    (select private.can_use('expenses'))
    and ((select private.is_admin()) or private.is_trip_member(trip_id))
  );

-- Tells the others only when someone starts or stops, not each time in between.
-- For each row, because going on is also an insert that finds the row there.
create trigger tell_changed after insert or delete on public.expense_editors
  for each row execute function private.tell_changed();
create trigger tell_taken_over after update on public.expense_editors
  for each row when (old.user_id <> new.user_id or old.until < now())
  execute function private.tell_changed();

-- Starts or goes on with changing an expense. Returns who has it: the current
-- person, or someone else who is still busy.
create function public.start_edit(p_expense_id uuid)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_trip_id uuid;
begin
  select trip_id into v_trip_id from public.expenses where id = p_expense_id;
  if not found then
    raise exception 'This expense does not exist.' using errcode = 'P0002';
  end if;
  perform private.require_member(v_trip_id, true);
  insert into public.expense_editors as editor (expense_id, trip_id, user_id, until)
  values (p_expense_id, v_trip_id, auth.uid(), now() + interval '50 seconds')
  on conflict (expense_id) do update set user_id = excluded.user_id, until = excluded.until
    where editor.user_id = excluded.user_id or editor.until < now();
  return (select user_id from public.expense_editors where expense_id = p_expense_id);
end;
$$;
revoke execute on function public.start_edit(uuid) from public, anon;
grant execute on function public.start_edit(uuid) to authenticated;

create function public.stop_edit(p_expense_id uuid)
returns void
language sql security definer set search_path = ''
as $$
  delete from public.expense_editors where expense_id = p_expense_id and user_id = auth.uid();
$$;
revoke execute on function public.stop_edit(uuid) from public, anon;
grant execute on function public.stop_edit(uuid) to authenticated;
