-- An admin can turn a service on or off for each person. One admin is the
-- owner: always an admin, with access to everything, whatever anyone tries.

alter table public.profiles
  add column is_owner boolean not null default false,
  add column can_use_expenses boolean not null default true,
  add column can_use_dates boolean not null default true,
  add constraint owner_has_everything
    check (not is_owner or (is_admin and can_use_expenses and can_use_dates));
create unique index one_owner on public.profiles (is_owner) where is_owner;

-- The owner is the admin who was there first. To change this, use the
-- dashboard: the app cannot.
update public.profiles set is_owner = true
where id = (
  select profile.id
  from public.profiles as profile
  join auth.users as account on account.id = profile.id
  where profile.is_admin
  order by account.created_at
  limit 1
);

create function private.can_use(p_service text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce((
    select case p_service
      when 'expenses' then can_use_expenses
      when 'dates' then can_use_dates
    end
    from public.profiles where id = (select auth.uid())
  ), false);
$$;
revoke execute on function private.can_use(text) from public, anon;
grant execute on function private.can_use(text) to authenticated;

-- Reading: these rules come on top of the others.
create policy "Only with access" on public.trips as restrictive
  for select to authenticated using ((select private.can_use('expenses')));
create policy "Only with access" on public.trip_members as restrictive
  for select to authenticated using ((select private.can_use('expenses')));
create policy "Only with access" on public.expenses as restrictive
  for select to authenticated using ((select private.can_use('expenses')));
create policy "Only with access" on public.expense_shares as restrictive
  for select to authenticated using ((select private.can_use('expenses')));
create policy "Only with access" on public.trip_log as restrictive
  for select to authenticated using ((select private.can_use('expenses')));
create policy "Only with access" on public.polls as restrictive
  for select to authenticated using ((select private.can_use('dates')));
create policy "Only with access" on public.poll_members as restrictive
  for select to authenticated using ((select private.can_use('dates')));
create policy "Only with access" on public.poll_dates as restrictive
  for select to authenticated using ((select private.can_use('dates')));
create policy "Only with access" on public.poll_answers as restrictive
  for select to authenticated using ((select private.can_use('dates')));

-- Changing: this holds for every function that changes these tables, also for
-- functions that are added later. The dashboard has no user and is not stopped.
create function private.check_access()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is not null and not private.can_use(tg_argv[0]) then
    raise exception 'You cannot use this service.' using errcode = '42501';
  end if;
  return null;
end;
$$;
revoke execute on function private.check_access() from public, anon, authenticated;

create trigger check_access before insert or update or delete on public.trips
  for each statement execute function private.check_access('expenses');
create trigger check_access before insert or update or delete on public.trip_members
  for each statement execute function private.check_access('expenses');
create trigger check_access before insert or update or delete on public.expenses
  for each statement execute function private.check_access('expenses');
create trigger check_access before insert or update or delete on public.expense_shares
  for each statement execute function private.check_access('expenses');
create trigger check_access before insert or update or delete on public.polls
  for each statement execute function private.check_access('dates');
create trigger check_access before insert or update or delete on public.poll_members
  for each statement execute function private.check_access('dates');
create trigger check_access before insert or update or delete on public.poll_dates
  for each statement execute function private.check_access('dates');
create trigger check_access before insert or update or delete on public.poll_answers
  for each statement execute function private.check_access('dates');

-- p_right is "admin", "expenses" or "dates". Only the owner makes and unmakes admins.
create function public.set_access(p_user_id uuid, p_right text, p_allowed boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_admin();
  if exists (select 1 from public.profiles where id = p_user_id and is_owner) then
    raise exception 'The owner always has access.' using errcode = '42501';
  end if;
  if p_right = 'admin' then
    if not exists (select 1 from public.profiles where id = auth.uid() and is_owner) then
      raise exception 'Only the owner can do this.' using errcode = '42501';
    end if;
    update public.profiles set is_admin = p_allowed where id = p_user_id;
  elsif p_right = 'expenses' then
    update public.profiles set can_use_expenses = p_allowed where id = p_user_id;
  elsif p_right = 'dates' then
    update public.profiles set can_use_dates = p_allowed where id = p_user_id;
  else
    raise exception 'Unknown right.' using errcode = '22023';
  end if;
end;
$$;
revoke execute on function public.set_access(uuid, text, boolean) from public, anon;
grant execute on function public.set_access(uuid, text, boolean) to authenticated;
