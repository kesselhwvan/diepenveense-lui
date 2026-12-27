-- The switch for everyone now only moves the switches of all people to one side.
-- It no longer locks them, so afterwards each person can be turned on or off.

-- Who had no access because a service was off for everyone keeps it that way.
update public.profiles set can_use_expenses = false
where not is_owner and not (select enabled from public.services where name = 'expenses');
update public.profiles set can_use_dates = false
where not is_owner and not (select enabled from public.services where name = 'dates');

comment on column public.services.enabled is
  'The side that the switch for everyone was last moved to. Access is in profiles.';

-- Only what is chosen for the person counts. The owner can always use a
-- service, but as a regular user only if it is on for everyone.
create or replace function private.can_use(p_service text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce((
    select case
      when is_owner then
        not private.as_member()
        or exists (select 1 from public.services where name = p_service and enabled)
      when p_service = 'expenses' then can_use_expenses
      when p_service = 'dates' then can_use_dates
    end
    from public.profiles where id = (select auth.uid())
  ), false);
$$;

create or replace function public.set_service_enabled(p_service text, p_enabled boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_admin();
  update public.services set enabled = p_enabled where name = p_service;
  if not found then
    raise exception 'Unknown service.' using errcode = '22023';
  end if;
  update public.profiles
  set can_use_expenses = case when p_service = 'expenses' then p_enabled else can_use_expenses end,
      can_use_dates = case when p_service = 'dates' then p_enabled else can_use_dates end
  where not is_owner;
end;
$$;
