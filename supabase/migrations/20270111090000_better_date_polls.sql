-- Date polls: a choice can be several days, such as a weekend. An answer can be
-- maybe, with a reason. And who made the poll picks the date in the end.

-- One choice, from `day` on. Each day can start only one choice in a poll.
alter table public.poll_dates
  add column days smallint not null default 1 check (days between 1 and 14),
  add column picked boolean not null default false;
create unique index on public.poll_dates (poll_id) where picked;

-- Yes, no, or empty for maybe. Older apps leave a maybe out.
alter table public.poll_answers
  alter column available drop not null,
  add column reason text check (char_length(reason) between 1 and 200),
  add constraint reason_for_maybe check (reason is null or available is null);

-- Choices ----------------------------------------------------------------------

-- `p_lengths` says for each day how many days the choice lasts. Older apps leave it out.
drop function public.add_poll_dates(uuid, date[]);
create function public.add_poll_dates(p_poll_id uuid, p_days date[], p_lengths integer[] default null)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_poll_member(p_poll_id);
  if coalesce(cardinality(p_days), 0) not between 1 and 100 then
    raise exception 'Choose between 1 and 100 dates.' using errcode = '23514';
  end if;
  insert into public.poll_dates (poll_id, day, days)
  select p_poll_id, choice.day, coalesce(choice.length, 1)
  from unnest(p_days, p_lengths) as choice (day, length)
  where choice.day is not null
  on conflict do nothing;
end;
$$;

drop function public.create_poll(text, date[], uuid[], boolean);
create function public.create_poll(
  p_name text,
  p_days date[],
  p_member_ids uuid[] default '{}',
  p_locked boolean default false,
  p_lengths integer[] default null
)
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
  insert into public.polls (name, created_by, locked)
  values (btrim(p_name), v_user_id, p_locked)
  returning id into v_poll_id;
  insert into public.poll_members (poll_id, user_id)
  select v_poll_id, member_id from unnest(v_member_ids) as member_id
  on conflict do nothing;
  perform public.add_poll_dates(v_poll_id, p_days, p_lengths);
  return v_poll_id;
end;
$$;

-- Answers ----------------------------------------------------------------------

drop function public.answer_poll(uuid, date, boolean);
create function public.answer_poll(
  p_poll_id uuid, p_day date, p_available boolean, p_reason text default null
)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_poll_member(p_poll_id);
  insert into public.poll_answers (poll_id, day, user_id, available, reason)
  values (p_poll_id, p_day, auth.uid(), p_available, nullif(btrim(p_reason), ''))
  on conflict (poll_id, day, user_id) do update
    set available = excluded.available, reason = excluded.reason;
end;
$$;

-- Yes to every choice that the current person has not answered yet.
create function public.answer_rest(p_poll_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_poll_member(p_poll_id);
  insert into public.poll_answers (poll_id, day, user_id, available)
  select p_poll_id, day, auth.uid(), true from public.poll_dates where poll_id = p_poll_id
  on conflict do nothing;
end;
$$;

-- Picking ----------------------------------------------------------------------

alter table public.notices drop constraint notices_kind_check;
alter table public.notices add constraint notices_kind_check
  check (kind in ('added', 'ready', 'settled', 'expense', 'picked'));
insert into public.push_kinds (kind, enabled) values ('picked', true);

-- Picks one choice, or none with an empty day. For who made the poll, and admins.
create function public.pick_poll_date(p_poll_id uuid, p_day date)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_poll_member(p_poll_id);
  if not private.is_admin() and not exists (
    select 1 from public.polls where id = p_poll_id and created_by = auth.uid()
  ) then
    raise exception 'Only who made this poll can pick the date.' using errcode = '42501';
  end if;
  -- Already so, such as after two taps: nobody needs to hear it again.
  if p_day is not distinct from (
    select day from public.poll_dates where poll_id = p_poll_id and picked
  ) then
    return;
  end if;

  update public.poll_dates set picked = false where poll_id = p_poll_id and picked;
  delete from public.notices where poll_id = p_poll_id and kind = 'picked';
  if p_day is null then
    return;
  end if;
  update public.poll_dates set picked = true where poll_id = p_poll_id and day = p_day;
  if not found then
    raise exception 'This date is not in the poll.' using errcode = 'P0002';
  end if;
  insert into public.notices (user_id, actor_id, poll_id, kind)
  select user_id, auth.uid(), p_poll_id, 'picked'
  from public.poll_members where poll_id = p_poll_id and user_id <> auth.uid();
end;
$$;

-- An admin can delete the picked date, and then it is not picked anymore.
create function private.forget_picked()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.notices where poll_id = old.poll_id and kind = 'picked';
  return null;
end;
$$;
create trigger forget_picked after delete on public.poll_dates
  for each row when (old.picked) execute function private.forget_picked();

-- The push notification says which date it is.
drop function public.collect_push(uuid);
create function public.collect_push(p_job uuid)
returns table (
  endpoint text, p256dh text, auth text,
  kind text, group_name text, actor_name text, description text, cents integer, path text,
  picked_day date, picked_days smallint
)
language plpgsql security definer set search_path = ''
as $$
declare
  v_notice_ids bigint[];
begin
  update private.push_jobs set collected = true
  where id = p_job and not collected and at > now() - interval '1 hour'
  returning notice_ids into v_notice_ids;
  return query
    select
      phone.endpoint, phone.p256dh, phone.auth,
      notice.kind, coalesce(trip.name, poll.name), actor.display_name, expense.description, notice.cents,
      case when notice.trip_id is null then '/dates/' || notice.poll_id
        else '/expenses/' || notice.trip_id || case when notice.kind = 'settled' then '/settlement' else '' end
      end,
      picked.day, picked.days
    from public.notices as notice
    join public.push_phones as phone on phone.user_id = notice.user_id
    join public.profiles as person on person.id = notice.user_id
    join public.push_kinds as setting on setting.enabled and setting.kind = case
      when notice.kind <> 'added' then notice.kind
      when notice.trip_id is null then 'added_poll'
      else 'added_trip' end
    left join public.trips as trip on trip.id = notice.trip_id
    left join public.polls as poll on poll.id = notice.poll_id
    left join public.poll_dates as picked on picked.poll_id = notice.poll_id and picked.picked
    left join public.profiles as actor on actor.id = notice.actor_id
    left join public.expenses as expense on expense.id = notice.expense_id
    where notice.id = any (v_notice_ids)
      and case when notice.trip_id is null then person.can_use_dates else person.can_use_expenses end;
end;
$$;
revoke execute on function public.collect_push(uuid) from public, authenticated;
grant execute on function public.collect_push(uuid) to anon;

revoke execute on function
  public.add_poll_dates(uuid, date[], integer[]),
  public.create_poll(text, date[], uuid[], boolean, integer[]),
  public.answer_poll(uuid, date, boolean, text),
  public.answer_rest(uuid),
  public.pick_poll_date(uuid, date),
  private.forget_picked()
from public, anon;
grant execute on function
  public.add_poll_dates(uuid, date[], integer[]),
  public.create_poll(text, date[], uuid[], boolean, integer[]),
  public.answer_poll(uuid, date, boolean, text),
  public.answer_rest(uuid),
  public.pick_poll_date(uuid, date)
to authenticated;
