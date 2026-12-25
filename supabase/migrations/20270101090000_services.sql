-- An admin can turn a service off for everyone at once. What was chosen for each
-- person stays, and counts again when the service is back on. The owner always
-- has access.

create table public.services (
  -- The same as the path in src/services.ts.
  name text primary key,
  enabled boolean not null default true
);
insert into public.services (name) values ('expenses'), ('dates');

alter table public.services enable row level security;
revoke all on public.services from anon, authenticated;
grant select on public.services to authenticated;
create policy "Friends can see which services are on" on public.services
  for select to authenticated using (true);

-- As before, but the service must also be on.
create or replace function private.can_use(p_service text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce((
    select is_owner or (
      case p_service
        when 'expenses' then can_use_expenses
        when 'dates' then can_use_dates
      end
      and exists (select 1 from public.services where name = p_service and enabled)
    )
    from public.profiles where id = (select auth.uid())
  ), false);
$$;

create function public.set_service_enabled(p_service text, p_enabled boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_admin();
  update public.services set enabled = p_enabled where name = p_service;
  if not found then
    raise exception 'Unknown service.' using errcode = '22023';
  end if;
end;
$$;
revoke execute on function public.set_service_enabled(text, boolean) from public, anon;
grant execute on function public.set_service_enabled(text, boolean) to authenticated;
