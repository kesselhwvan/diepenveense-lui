-- Push notifications: every notice also goes to the phones of who it is for, if
-- that person turned it on there and an admin did not turn off that kind.
--
-- The Edge Function `push` does the sending, because it has the secret key. It
-- gets only a random, one-time number, and collects the messages with that.

create extension if not exists pg_net with schema extensions;

-- What is sent ----------------------------------------------------------------

create table public.push_kinds (
  kind text primary key,
  enabled boolean not null default true
);
insert into public.push_kinds (kind, enabled) values
  ('added_trip', true), ('added_poll', true), ('ready', true), ('settled', true), ('expense', false);

alter table public.push_kinds enable row level security;
revoke all on public.push_kinds from anon, authenticated;
grant select on public.push_kinds to authenticated;
create policy "Everyone sees what is sent" on public.push_kinds
  for select to authenticated using (true);
create trigger tell_changed after insert or update or delete on public.push_kinds
  for each statement execute function private.tell_changed();

create function public.set_push_kind(p_kind text, p_enabled boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_admin();
  update public.push_kinds set enabled = p_enabled where kind = p_kind;
  if not found then
    raise exception 'Unknown kind.' using errcode = '22023';
  end if;
end;
$$;
revoke execute on function public.set_push_kind(text, boolean) from public, anon;
grant execute on function public.set_push_kind(text, boolean) to authenticated;

-- A notice for a new expense ---------------------------------------------------

alter table public.notices add column expense_id uuid references public.expenses (id) on delete cascade;
create index on public.notices (expense_id);
alter table public.notices drop constraint notices_kind_check;
alter table public.notices add constraint notices_kind_check
  check (kind in ('added', 'ready', 'settled', 'expense'));

-- For who shares in it, and only while an admin has this kind on: it can be a
-- lot of notices.
create function private.notify_expense()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if exists (select 1 from public.push_kinds where kind = 'expense' and enabled) then
    insert into public.notices (user_id, actor_id, trip_id, expense_id, kind, cents)
    select share.user_id, auth.uid(), share.trip_id, share.expense_id, 'expense', share.cents
    from added as share join public.expenses as expense on expense.id = share.expense_id
    -- A change to an expense also writes its shares again.
    where expense.version = 1 and share.user_id <> auth.uid();
  end if;
  return null;
end;
$$;
create trigger notify after insert on public.expense_shares
  referencing new table as added
  for each statement execute function private.notify_expense();

-- The phones -------------------------------------------------------------------

-- Where to send, and the keys that only that phone can read with. Nobody can
-- see these through the API.
create table public.push_phones (
  endpoint text primary key check (
    length(endpoint) < 1000
    -- Only the services of Apple, Google, Mozilla and Microsoft, so nobody can
    -- make the server send something elsewhere.
    and endpoint ~ '^https://([a-z0-9-]+\.)*(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)/'
  ),
  user_id uuid not null references public.profiles (id) on delete cascade,
  p256dh text not null check (length(p256dh) between 80 and 100),
  auth text not null check (length(auth) between 20 and 30),
  saved_at timestamptz not null default now()
);
create index on public.push_phones (user_id);
alter table public.push_phones enable row level security;
revoke all on public.push_phones from anon, authenticated;

-- A phone belongs to who logged in there last.
create function public.save_push_phone(p_endpoint text, p_p256dh text, p_auth text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Log in first.' using errcode = '42501';
  end if;
  insert into public.push_phones (endpoint, user_id, p256dh, auth)
  values (p_endpoint, auth.uid(), p_p256dh, p_auth)
  on conflict (endpoint) do update
    set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, saved_at = now();
  -- More phones than anyone has: the oldest are no longer in use.
  delete from public.push_phones where endpoint in (
    select endpoint from public.push_phones where user_id = auth.uid()
    order by saved_at desc, endpoint offset 10
  );
end;
$$;
revoke execute on function public.save_push_phone(text, text, text) from public, anon;
grant execute on function public.save_push_phone(text, text, text) to authenticated;

create function public.remove_push_phone(p_endpoint text)
returns void
language sql security definer set search_path = ''
as $$
  delete from public.push_phones where endpoint = p_endpoint and user_id = auth.uid();
$$;
revoke execute on function public.remove_push_phone(text) from public, anon;
grant execute on function public.remove_push_phone(text) to authenticated;

-- Sending ----------------------------------------------------------------------

create table private.push_jobs (
  id uuid primary key default gen_random_uuid(),
  notice_ids bigint[] not null,
  collected boolean not null default false,
  at timestamptz not null default now()
);

create function private.start_push()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_notice_ids bigint[];
  v_job uuid;
begin
  select array_agg(id) into v_notice_ids from added
  where exists (select 1 from public.push_phones where push_phones.user_id = added.user_id);
  if v_notice_ids is null then
    return null;
  end if;
  delete from private.push_jobs where at < now() - interval '1 day';
  insert into private.push_jobs (notice_ids) values (v_notice_ids) returning id into v_job;
  -- This goes out after the change is saved. The region keeps it in Frankfurt.
  perform net.http_post(
    url := 'https://rtzlznezfsqdtoqqriko.supabase.co/functions/v1/push',
    body := jsonb_build_object('job', v_job),
    headers := '{"Content-Type": "application/json", "x-region": "eu-central-1"}'::jsonb,
    timeout_milliseconds := 10000
  );
  return null;
exception when others then
  -- Saving must go on. The notice is in the app anyway.
  return null;
end;
$$;
create trigger start_push after insert on public.notices
  referencing new table as added
  for each statement execute function private.start_push();

-- What to send for a job, once. Knowing the random number is the permission.
create function public.collect_push(p_job uuid)
returns table (
  endpoint text, p256dh text, auth text,
  kind text, group_name text, actor_name text, description text, cents integer, path text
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
      end
    from public.notices as notice
    join public.push_phones as phone on phone.user_id = notice.user_id
    join public.profiles as person on person.id = notice.user_id
    join public.push_kinds as setting on setting.enabled and setting.kind = case
      when notice.kind <> 'added' then notice.kind
      when notice.trip_id is null then 'added_poll'
      else 'added_trip' end
    left join public.trips as trip on trip.id = notice.trip_id
    left join public.polls as poll on poll.id = notice.poll_id
    left join public.profiles as actor on actor.id = notice.actor_id
    left join public.expenses as expense on expense.id = notice.expense_id
    where notice.id = any (v_notice_ids)
      and case when notice.trip_id is null then person.can_use_dates else person.can_use_expenses end;
end;
$$;
revoke execute on function public.collect_push(uuid) from public, authenticated;
grant execute on function public.collect_push(uuid) to anon;

-- Phones where the app was removed or notifications were turned off.
create function public.forget_push_phones(p_job uuid, p_endpoints text[])
returns void
language sql security definer set search_path = ''
as $$
  delete from public.push_phones as phone
  where phone.endpoint = any (p_endpoints) and phone.user_id in (
    select notice.user_id from public.notices as notice
    join private.push_jobs as job on notice.id = any (job.notice_ids)
    where job.id = p_job and job.collected
  );
$$;
revoke execute on function public.forget_push_phones(uuid, text[]) from public, authenticated;
grant execute on function public.forget_push_phones(uuid, text[]) to anon;
