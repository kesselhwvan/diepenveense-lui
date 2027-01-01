-- Everyone chooses which push notifications they get, where an admin used to
-- choose for all. Nothing is on until someone turns it on.

drop table public.push_kinds;
create table public.push_kinds (
  user_id uuid not null references public.profiles (id) on delete cascade,
  -- A row means that this person wants it.
  kind text not null
    check (kind in ('added_trip', 'added_poll', 'ready', 'settled', 'expense', 'picked')),
  primary key (user_id, kind)
);
alter table public.push_kinds enable row level security;
revoke all on public.push_kinds from anon, authenticated;
grant select on public.push_kinds to authenticated;
create policy "Everyone sees their own choices" on public.push_kinds
  for select to authenticated using (user_id = (select auth.uid()));

create or replace function public.set_push_kind(p_kind text, p_enabled boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Log in first.' using errcode = '42501';
  end if;
  if p_enabled then
    insert into public.push_kinds (user_id, kind) values (auth.uid(), p_kind) on conflict do nothing;
  else
    delete from public.push_kinds where user_id = auth.uid() and kind = p_kind;
  end if;
end;
$$;

-- A new expense gives a notice only to who wants it: it can be a lot of notices.
create or replace function private.notify_expense()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.notices (user_id, actor_id, trip_id, expense_id, kind, cents)
  select share.user_id, auth.uid(), share.trip_id, share.expense_id, 'expense', share.cents
  from added as share
  join public.expenses as expense on expense.id = share.expense_id
  join public.push_kinds as wanted on wanted.user_id = share.user_id and wanted.kind = 'expense'
  -- A change to an expense also writes its shares again.
  where expense.version = 1 and share.user_id <> auth.uid();
  return null;
end;
$$;

-- The same as before, with the choice of who gets it.
create or replace function public.collect_push(p_job uuid)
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
    join public.push_kinds as wanted on wanted.user_id = notice.user_id and wanted.kind = case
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
