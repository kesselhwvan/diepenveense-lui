-- A date poll now works like a list: it has people on it, they can lock it, and
-- an admin can move it to the trash. Every friend still sees that a poll exists
-- and who is on it, and can join it. Only its people see the dates and answers.

alter table public.polls
  add column locked boolean not null default false,
  add column deleted boolean not null default false;

create table public.poll_members (
  poll_id uuid not null references public.polls (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  primary key (poll_id, user_id)
);
create index on public.poll_members (user_id);

-- For polls from before: who made it and everyone who answered.
insert into public.poll_members (poll_id, user_id)
select id, created_by from public.polls where created_by is not null
union
select poll_id, user_id from public.poll_answers;

-- Someone who leaves a poll takes their answers along.
alter table public.poll_answers
  add foreign key (poll_id, user_id) references public.poll_members (poll_id, user_id)
  on delete cascade;

-- Reading --------------------------------------------------------------------

create function private.my_poll_ids()
returns setof uuid
language sql stable security definer set search_path = ''
as $$
  select poll_id from public.poll_members where user_id = (select auth.uid());
$$;

alter table public.poll_members enable row level security;
revoke all on public.poll_members from anon, authenticated;
grant select on public.poll_members to authenticated;
create policy "Friends can see who is on a poll" on public.poll_members
  for select to authenticated using (true);

drop policy "Friends can see all poll dates" on public.poll_dates;
create policy "Members and admins can see poll dates" on public.poll_dates
  for select to authenticated
  using ((select private.is_admin()) or poll_id = any (array(select private.my_poll_ids())));
drop policy "Friends can see all answers" on public.poll_answers;
create policy "Members and admins can see answers" on public.poll_answers
  for select to authenticated
  using ((select private.is_admin()) or poll_id = any (array(select private.my_poll_ids())));

-- Changing -------------------------------------------------------------------

-- Stops unless the current user is on the poll or an admin. Locks the row until
-- the change is done, so nobody can change the poll halfway through.
create function private.require_poll_member(p_poll_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_deleted boolean;
begin
  select deleted into v_deleted from public.polls where id = p_poll_id for update;
  if v_deleted is null
    or not (private.is_admin() or p_poll_id in (select private.my_poll_ids())) then
    raise exception 'You are not on this poll.' using errcode = '42501';
  end if;
  if v_deleted then
    raise exception 'This poll is in the trash.' using errcode = 'P0001';
  end if;
end;
$$;

-- As before, but only for people on the poll.
create or replace function public.add_poll_dates(p_poll_id uuid, p_days date[])
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_poll_member(p_poll_id);
  if coalesce(cardinality(p_days), 0) not between 1 and 100 then
    raise exception 'Choose between 1 and 100 dates.' using errcode = '23514';
  end if;
  insert into public.poll_dates (poll_id, day)
  select p_poll_id, day from unnest(p_days) as day
  on conflict do nothing;
end;
$$;

-- Always answers for the current user, never for someone else.
create or replace function public.answer_poll(p_poll_id uuid, p_day date, p_available boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_poll_member(p_poll_id);
  insert into public.poll_answers (poll_id, day, user_id, available)
  values (p_poll_id, p_day, auth.uid(), p_available)
  on conflict (poll_id, day, user_id) do update set available = excluded.available;
end;
$$;

-- Unless they are an admin, the person who makes it is always on it.
drop function public.create_poll(text, date[]);
create function public.create_poll(p_name text, p_days date[], p_member_ids uuid[] default '{}')
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_member_ids uuid[] := p_member_ids;
  v_poll_id uuid;
begin
  if v_user_id is null then
    raise exception 'Log in first.' using errcode = '42501';
  end if;
  if not private.is_admin() or coalesce(cardinality(v_member_ids), 0) = 0 then
    v_member_ids := array_append(v_member_ids, v_user_id);
  end if;
  insert into public.polls (name, created_by)
  values (btrim(p_name), v_user_id)
  returning id into v_poll_id;
  insert into public.poll_members (poll_id, user_id)
  select v_poll_id, member_id from unnest(v_member_ids) as member_id
  on conflict do nothing;
  perform public.add_poll_dates(v_poll_id, p_days);
  return v_poll_id;
end;
$$;

create function public.join_poll(p_poll_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_poll public.polls;
begin
  if auth.uid() is null then
    raise exception 'Log in first.' using errcode = '42501';
  end if;
  select * into v_poll from public.polls where id = p_poll_id for update;
  if v_poll.id is null or v_poll.locked or v_poll.deleted then
    raise exception 'You cannot join this poll.' using errcode = 'P0001';
  end if;
  insert into public.poll_members (poll_id, user_id)
  values (p_poll_id, auth.uid())
  on conflict do nothing;
end;
$$;

create function public.update_poll(
  p_poll_id uuid,
  p_name text,
  p_add_ids uuid[],
  p_remove_ids uuid[]
)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_poll_member(p_poll_id);
  if (select locked from public.polls where id = p_poll_id) then
    raise exception 'This poll is locked.' using errcode = 'P0001';
  end if;
  update public.polls set name = btrim(p_name) where id = p_poll_id;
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

create function public.set_poll_locked(p_poll_id uuid, p_locked boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_poll_member(p_poll_id);
  update public.polls set locked = p_locked where id = p_poll_id;
end;
$$;

create function public.set_poll_deleted(p_poll_id uuid, p_deleted boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_admin();
  update public.polls set deleted = p_deleted where id = p_poll_id;
end;
$$;

-- Only polls that are in the trash.
create function public.erase_polls(p_poll_ids uuid[])
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_admin();
  delete from public.polls where id = any (p_poll_ids) and deleted;
end;
$$;

-- Replaced by update_poll and the trash.
drop function public.rename_poll(uuid, text);
drop function public.delete_poll(uuid);

revoke execute on function private.my_poll_ids(), private.require_poll_member(uuid)
from public, anon, authenticated;
grant execute on function private.my_poll_ids() to authenticated;
revoke execute on function
  public.create_poll(text, date[], uuid[]),
  public.join_poll(uuid),
  public.update_poll(uuid, text, uuid[], uuid[]),
  public.set_poll_locked(uuid, boolean),
  public.set_poll_deleted(uuid, boolean),
  public.erase_polls(uuid[])
from public, anon;
grant execute on function
  public.create_poll(text, date[], uuid[]),
  public.join_poll(uuid),
  public.update_poll(uuid, text, uuid[], uuid[]),
  public.set_poll_locked(uuid, boolean),
  public.set_poll_deleted(uuid, boolean),
  public.erase_polls(uuid[])
to authenticated;
