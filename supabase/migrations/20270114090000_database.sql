-- The whole database: tables, functions, and the rules for who can read and
-- change what.
--
-- The app can only read the tables. All changes go through functions, which check
-- what someone may do. Never edit this file after it has been applied; put a
-- change in a new migration next to it.

create extension if not exists pg_net with schema extensions;

-- For what the app cannot call.
create schema private;
grant usage on schema private to authenticated;

-- People ---------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 60),
  is_admin boolean not null default false,
  -- One admin is the owner: always an admin, with access to everything.
  is_owner boolean not null default false,
  can_use_expenses boolean not null default true,
  can_use_dates boolean not null default true,
  constraint owner_has_everything
    check (not is_owner or (is_admin and can_use_expenses and can_use_dates))
);
create unique index one_owner on public.profiles (is_owner) where is_owner;

create table public.services (
  -- The same as the path in src/services.ts.
  name text primary key,
  enabled boolean not null default true
);
comment on column public.services.enabled is
  'The side that the switch for everyone was last moved to. Access is in profiles.';
insert into public.services (name) values ('expenses'), ('dates');

-- Cost splitting -------------------------------------------------------------

create table public.trips (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 60),
  created_by uuid references public.profiles (id) on delete set null,
  settled boolean not null default false,
  created_at timestamptz not null default now(),
  -- In the trash. The list keeps its people and expenses, but nobody can change it.
  deleted boolean not null default false,
  locked boolean not null default false
);

create table public.trip_members (
  trip_id uuid not null references public.trips (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  -- Signed off: all expenses of this person are on the list.
  ready boolean not null default false,
  primary key (trip_id, user_id)
);
create index on public.trip_members (user_id);

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  payer_id uuid not null,
  -- Whole cents. The shares always add up to this amount.
  cents integer not null check (cents between 1 and 999999999),
  description text not null default '' check (char_length(description) <= 200),
  expense_date date not null,
  created_at timestamptz not null default now(),
  -- Who entered it.
  created_by uuid references public.profiles (id) on delete set null,
  -- Divided by percentage. `times` of the shares then has hundredths of a percent,
  -- so 33.34% is 3334, and together they are exactly 10000.
  in_percent boolean not null default false,
  -- Goes up with every change. The app sends the version that someone started
  -- from, and saving fails if there is a newer one.
  version integer not null default 1,
  unique (id, trip_id),
  -- Someone who paid cannot be removed from the list.
  foreign key (trip_id, payer_id) references public.trip_members (trip_id, user_id)
);
create index on public.expenses (trip_id, payer_id);
create index on public.expenses (created_by);

-- At most 10,000 euros. "Not valid" leaves older expenses alone. Keep this number
-- in step with src/features/expenses/money.ts.
alter table public.expenses
  add constraint expenses_cents_limit check (cents <= 1000000) not valid;

create table public.expense_shares (
  expense_id uuid not null,
  trip_id uuid not null,
  user_id uuid not null,
  -- How many times this person counts, such as 2 for two drinks.
  times integer not null check (times between 1 and 10000),
  cents integer not null check (cents >= 0),
  primary key (expense_id, user_id),
  foreign key (expense_id, trip_id) references public.expenses (id, trip_id) on delete cascade,
  -- Someone who shares an expense cannot be removed from the list.
  foreign key (trip_id, user_id) references public.trip_members (trip_id, user_id)
);
create index on public.expense_shares (trip_id, user_id);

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

-- A record of every saved change to a list and its expenses, with one line for
-- each property that changed. Triggers write the lines, and nobody can change
-- them. They go together with the list, when the trash is emptied.
create table public.trip_log (
  id bigint generated always as identity primary key,
  trip_id uuid not null references public.trips (id) on delete cascade,
  -- Empty for a change to the list itself. No reference, because the lines of a
  -- deleted expense stay.
  expense_id uuid,
  at timestamptz not null default now(),
  -- Who made the change. Empty for changes outside the app.
  user_id uuid references public.profiles (id) on delete set null,
  -- What happened. For a list: start, created, name, members, added, removed,
  -- locked, settled, deleted. For an expense: start, added, description, cents,
  -- payer, shares, percentages, date, deleted. "start" is what was there before
  -- this record.
  kind text not null,
  -- The new value. People are ids; shares are ids with how many times they count.
  value jsonb not null default 'null'
);
create index on public.trip_log (trip_id, id);
create index on public.trip_log (expense_id);
create index on public.trip_log (user_id);

-- Date polls -----------------------------------------------------------------

create table public.polls (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 60),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  locked boolean not null default false,
  deleted boolean not null default false
);

-- The choices. One can be several days, such as a weekend. Each day can start
-- only one choice in a poll.
create table public.poll_dates (
  poll_id uuid not null references public.polls (id) on delete cascade,
  day date not null,
  days smallint not null default 1 check (days between 1 and 14),
  -- The final date.
  picked boolean not null default false,
  primary key (poll_id, day)
);
create unique index on public.poll_dates (poll_id) where picked;

-- Has to come after poll_dates. Deleting a poll then first deletes the dates with
-- their answers, because an answer keeps its person on the poll.
create table public.poll_members (
  poll_id uuid not null references public.polls (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  primary key (poll_id, user_id)
);
create index on public.poll_members (user_id);

create table public.poll_answers (
  poll_id uuid not null,
  day date not null,
  user_id uuid not null references public.profiles (id) on delete cascade,
  -- Yes, no, or empty for maybe.
  available boolean,
  reason text check (char_length(reason) between 1 and 200),
  primary key (poll_id, day, user_id),
  foreign key (poll_id, day) references public.poll_dates (poll_id, day) on delete cascade,
  -- Someone who has answered cannot be removed from the poll.
  foreign key (poll_id, user_id) references public.poll_members (poll_id, user_id),
  constraint reason_for_maybe check (reason is null or available is null)
);
create index on public.poll_answers (user_id);

-- Notices and push notifications ---------------------------------------------

create table public.notices (
  id bigint generated always as identity primary key,
  -- Who it is for.
  user_id uuid not null references public.profiles (id) on delete cascade,
  -- Who caused it.
  actor_id uuid references public.profiles (id) on delete set null,
  -- What it is about: one of these two.
  trip_id uuid references public.trips (id) on delete cascade,
  poll_id uuid references public.polls (id) on delete cascade,
  -- added: someone put you on it. ready: everyone has signed off. settled: the list
  -- is settled. expense: you share in a new one. picked: the poll has a date.
  kind text not null check (kind in ('added', 'ready', 'settled', 'expense', 'picked')),
  -- For "settled": what you get back, or owe if it is below zero. For "expense":
  -- your part.
  cents integer,
  at timestamptz not null default now(),
  seen boolean not null default false,
  expense_id uuid references public.expenses (id) on delete cascade,
  check (num_nonnulls(trip_id, poll_id) = 1)
);
create index on public.notices (user_id, id);
create index on public.notices (actor_id);
create index on public.notices (trip_id);
create index on public.notices (poll_id);
create index on public.notices (expense_id);

-- A row means that this person wants this kind as a push notification.
create table public.push_kinds (
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null
    check (kind in ('added_trip', 'added_poll', 'ready', 'settled', 'expense', 'picked')),
  primary key (user_id, kind)
);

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

create table private.push_jobs (
  id uuid primary key default gen_random_uuid(),
  notice_ids bigint[] not null,
  collected boolean not null default false,
  at timestamptz not null default now()
);

-- Who may do what ------------------------------------------------------------

-- An admin can use the app as a regular user. The app then sends this header with
-- every request, and the rules ignore the admin rights. Use `is_admin` and
-- `can_use` in new rules, and not the columns themselves.
create function private.as_member()
returns boolean
language sql stable set search_path = ''
as $$
  select coalesce(
    nullif(current_setting('request.headers', true), '')::json ->> 'x-as-member' = '1', false);
$$;

create function private.is_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select not private.as_member() and exists (
    select 1 from public.profiles where id = (select auth.uid()) and is_admin
  );
$$;

-- Only what is chosen for the person counts. The owner can always use a
-- service, but as a regular user only if it is on for everyone.
create function private.can_use(p_service text)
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

-- Runs with the owner's rights, so rules can use it without checking themselves.
create function private.is_trip_member(p_trip_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.trip_members
    where trip_id = p_trip_id and user_id = (select auth.uid())
  );
$$;

-- The database looks up once per question which lists someone is on, instead of
-- again for every row.
create function private.my_trip_ids()
returns setof uuid
language sql stable security definer set search_path = ''
as $$
  select trip_id from public.trip_members where user_id = (select auth.uid());
$$;

create function private.my_poll_ids()
returns setof uuid
language sql stable security definer set search_path = ''
as $$
  select poll_id from public.poll_members where user_id = (select auth.uid());
$$;

create function private.require_admin()
returns void
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'Only an admin can do this.' using errcode = '42501';
  end if;
end;
$$;

-- Stops unless the current user is on the list or an admin. Locks the row until
-- the change is done, so nobody can change the list halfway through.
create function private.require_member(p_trip_id uuid, p_must_be_open boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_trip public.trips;
begin
  select * into v_trip from public.trips where id = p_trip_id for update;
  if not found or not (private.is_trip_member(p_trip_id) or private.is_admin()) then
    raise exception 'You are not a member of this list.' using errcode = '42501';
  end if;
  if v_trip.deleted then
    raise exception 'This list is in the trash.' using errcode = 'P0001';
  end if;
  if p_must_be_open and v_trip.settled then
    raise exception 'This list is settled.' using errcode = 'P0001';
  end if;
end;
$$;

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

-- Keep this number in step with src/features/expenses/types.ts.
create function private.max_open_trips()
returns integer
language sql immutable set search_path = ''
as $$ select 10 $$;

-- Stops if this person already made the most open lists allowed. Changes for the
-- same person wait for each other, so two cannot both take the last place.
create function private.require_room_for_trip(p_creator_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('open_trips/' || p_creator_id));
  if (
    select count(*) from public.trips
    where created_by = p_creator_id and not settled and not deleted
  ) >= private.max_open_trips() then
    raise exception 'There are too many open lists.' using errcode = 'DL001';
  end if;
end;
$$;

-- Everyone on a list can change and delete all of its expenses, not only the
-- ones they entered themselves.
create function public.can_edit(p_expense public.expenses)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select private.is_trip_member(p_expense.trip_id) or private.is_admin();
$$;

create function public.can_delete(p_trip public.trips)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select private.is_admin();
$$;

-- What happens by itself -----------------------------------------------------

-- Every user the owner adds gets a profile. The name starts as the part of the
-- email address before the @ and can be changed.
create function private.create_profile()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(nullif(left(split_part(new.email, '@', 1), 60), ''), 'Vriend'));
  return new;
end;
$$;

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

-- The signal says only which open app made the change, so that app does not get
-- the latest data twice. It is a random text for each time the app starts.
create function private.tell_changed()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  -- Once for each change, which often touches several tables.
  if current_setting('private.told', true) = txid_current()::text then
    return null;
  end if;
  perform set_config('private.told', txid_current()::text, true);
  perform realtime.send(
    jsonb_build_object('by',
      left(nullif(current_setting('request.headers', true), '')::json ->> 'x-app', 36)),
    'changed', 'changes', true
  );
  return null;
exception when others then
  -- Without a signal, the app shows the change a little later. Saving must go on.
  return null;
end;
$$;

create function private.log_change(p_trip_id uuid, p_expense_id uuid, p_kind text, p_value jsonb)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  -- While a list is being deleted for good, there is nothing left to write to.
  if exists (select 1 from public.trips where id = p_trip_id) then
    insert into public.trip_log (trip_id, expense_id, user_id, kind, value)
    values (
      p_trip_id,
      p_expense_id,
      (select id from public.profiles where id = auth.uid()),
      p_kind,
      coalesce(p_value, 'null')
    );
  end if;
end;
$$;

create function private.log_trip()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform private.log_change(new.id, null, 'created', to_jsonb(new.name));
    if new.locked then
      perform private.log_change(new.id, null, 'locked', to_jsonb(true));
    end if;
    return null;
  end if;
  if new.name is distinct from old.name then
    perform private.log_change(new.id, null, 'name', to_jsonb(new.name));
  end if;
  if new.locked is distinct from old.locked then
    perform private.log_change(new.id, null, 'locked', to_jsonb(new.locked));
  end if;
  if new.settled is distinct from old.settled then
    perform private.log_change(new.id, null, 'settled', to_jsonb(new.settled));
  end if;
  if new.deleted is distinct from old.deleted then
    perform private.log_change(new.id, null, 'deleted', to_jsonb(new.deleted));
  end if;
  return null;
end;
$$;

-- One line for everyone who was added or removed in the same change.
create function private.log_members()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.log_change(
    trip_id,
    null,
    case
      when tg_op = 'DELETE' then 'removed'
      when exists (
        select 1 from public.trip_log as log
        where log.trip_id = changed.trip_id and log.kind = 'members'
      ) then 'added'
      else 'members'
    end,
    jsonb_agg(user_id)
  )
  from changed
  group by trip_id;
  return null;
end;
$$;

create function private.log_expense()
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

-- Percentages have their own kind of line: "percentages".
create function private.log_shares()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.log_change(saved.trip_id, saved.expense_id, saved.kind, saved.shares)
  from (
    select
      changed.trip_id,
      changed.expense_id,
      case when expense.in_percent then 'percentages' else 'shares' end as kind,
      jsonb_object_agg(changed.user_id, changed.times) as shares
    from changed
    join public.expenses as expense on expense.id = changed.expense_id
    group by changed.trip_id, changed.expense_id, expense.in_percent
  ) as saved
  where jsonb_build_array(saved.kind, saved.shares) is distinct from (
    select jsonb_build_array(log.kind, log.value) from public.trip_log as log
    where log.expense_id = saved.expense_id and log.kind in ('shares', 'percentages')
    order by log.id desc
    limit 1
  );
  return null;
end;
$$;

-- Everyone can sign off right away, also while a list has no expenses. Who then
-- adds one after all is no longer ready.
create function private.not_ready_anymore()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  update public.trip_members set ready = false
  where trip_id = new.trip_id and user_id = auth.uid() and ready;
  if found then
    -- Also takes back the notice that everyone is ready.
    perform private.notify_ready(new.trip_id);
  end if;
  return null;
end;
$$;

-- Tells the others once everyone has signed off, and takes that back if it is
-- no longer true.
create function private.notify_ready(p_trip_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.notices where trip_id = p_trip_id and kind = 'ready';
  if (select count(*) > 1 and bool_and(ready) from public.trip_members where trip_id = p_trip_id)
    and exists (select 1 from public.expenses where trip_id = p_trip_id)
  then
    insert into public.notices (user_id, actor_id, trip_id, kind)
    select user_id, auth.uid(), p_trip_id, 'ready' from public.trip_members
    where trip_id = p_trip_id and user_id is distinct from auth.uid();
  end if;
end;
$$;

-- Being added to a list or date poll, and leaving it.
create function private.notify_trip_members()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.notices (user_id, actor_id, trip_id, kind)
    select user_id, auth.uid(), trip_id, 'added' from changed where user_id <> auth.uid();
  else
    delete from public.notices as notice using changed
    where notice.trip_id = changed.trip_id and notice.user_id = changed.user_id;
  end if;
  -- While a list is being deleted for good, there is nothing left to tell.
  perform private.notify_ready(trip_id) from (select distinct trip_id from changed) as list
  where exists (select 1 from public.trips where id = trip_id);
  return null;
end;
$$;

-- Settling, reopening and the trash.
create function private.notify_trip()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.deleted and not old.deleted then
    delete from public.notices where trip_id = new.id;
  elsif new.settled and not old.settled then
    delete from public.notices where trip_id = new.id and kind = 'ready';
    insert into public.notices (user_id, actor_id, trip_id, kind, cents)
    select
      member.user_id, auth.uid(), new.id, 'settled',
      coalesce((select sum(cents) from public.expenses
        where trip_id = new.id and payer_id = member.user_id), 0)
      - coalesce((select sum(cents) from public.expense_shares
        where trip_id = new.id and user_id = member.user_id), 0)
    from public.trip_members as member
    where member.trip_id = new.id and member.user_id is distinct from auth.uid();
  elsif old.settled and not new.settled then
    -- Open again, so everyone signs off again.
    delete from public.notices where trip_id = new.id and kind = 'settled';
    update public.trip_members set ready = false where trip_id = new.id and ready;
  end if;
  return null;
end;
$$;

-- A new expense gives a notice only to who wants it: it can be a lot of notices.
create function private.notify_expense()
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

create function private.notify_poll_members()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.notices (user_id, actor_id, poll_id, kind)
    select user_id, auth.uid(), poll_id, 'added' from changed where user_id <> auth.uid();
  else
    delete from public.notices as notice using changed
    where notice.poll_id = changed.poll_id and notice.user_id = changed.user_id;
  end if;
  return null;
end;
$$;

create function private.notify_poll()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.notices where poll_id = new.id;
  return null;
end;
$$;

-- Only a random, one-time number goes to the Edge Function `push`, which collects
-- the messages with that.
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

-- What the app calls: cost splitting -----------------------------------------

create function public.create_trip(
  p_name text,
  p_member_ids uuid[],
  p_locked boolean default false
)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_member_ids uuid[] := p_member_ids;
  v_trip_id uuid;
begin
  if v_user_id is null then
    raise exception 'Log in first.' using errcode = '42501';
  end if;
  if not private.is_admin() then
    v_member_ids := array_append(v_member_ids, v_user_id);
  end if;
  if coalesce(cardinality(v_member_ids), 0) = 0 then
    raise exception 'A list needs at least one person.' using errcode = 'P0001';
  end if;
  perform private.require_room_for_trip(v_user_id);
  insert into public.trips (name, created_by, locked)
  values (btrim(p_name), v_user_id, p_locked)
  returning id into v_trip_id;

  insert into public.trip_members (trip_id, user_id)
  select v_trip_id, member_id
  from unnest(v_member_ids) as member_id
  on conflict do nothing;
  return v_trip_id;
end;
$$;

-- Without a name, the name stays. The app sends that if someone only changed the
-- people, so a new name from someone else is not undone.
create function public.update_trip(
  p_trip_id uuid, p_name text, p_add_ids uuid[], p_remove_ids uuid[]
)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_member(p_trip_id, true);
  if (select locked from public.trips where id = p_trip_id) then
    raise exception 'This list is locked.' using errcode = 'P0001';
  end if;
  -- This also makes two changes to the same list wait for each other.
  update public.trips set name = coalesce(btrim(p_name), name) where id = p_trip_id;
  delete from public.trip_members
  where trip_id = p_trip_id and user_id = any (p_remove_ids);
  insert into public.trip_members (trip_id, user_id)
  select p_trip_id, member_id from unnest(p_add_ids) as member_id
  on conflict do nothing;
  if not exists (select 1 from public.trip_members where trip_id = p_trip_id) then
    raise exception 'A list needs at least one person.' using errcode = 'P0001';
  end if;
end;
$$;

create function public.join_trip(p_trip_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_trip public.trips;
begin
  if auth.uid() is null then
    raise exception 'Log in first.' using errcode = '42501';
  end if;
  select * into v_trip from public.trips where id = p_trip_id for update;
  if not found then
    raise exception 'This list does not exist.' using errcode = 'P0002';
  end if;
  if v_trip.deleted or v_trip.settled or v_trip.locked then
    raise exception 'This list is closed.' using errcode = 'P0001';
  end if;
  insert into public.trip_members (trip_id, user_id)
  values (p_trip_id, auth.uid())
  on conflict do nothing;
end;
$$;

create function public.set_ready(p_trip_id uuid, p_ready boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_member(p_trip_id, true);
  update public.trip_members set ready = p_ready
  where trip_id = p_trip_id and user_id = auth.uid();
  if not found then
    raise exception 'You are not a member of this list.' using errcode = '42501';
  end if;
  perform private.notify_ready(p_trip_id);
end;
$$;

create function public.set_trip_locked(p_trip_id uuid, p_locked boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_member(p_trip_id, true);
  update public.trips set locked = p_locked where id = p_trip_id;
end;
$$;

create function public.set_trip_settled(p_trip_id uuid, p_settled boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_trip public.trips;
begin
  perform private.require_member(p_trip_id, false);
  if not p_settled then
    perform private.require_admin();
    select * into v_trip from public.trips where id = p_trip_id for update;
    if v_trip.settled then
      perform private.require_room_for_trip(v_trip.created_by);
    end if;
  end if;
  update public.trips set settled = p_settled where id = p_trip_id;
end;
$$;

create function public.set_trip_deleted(p_trip_id uuid, p_deleted boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_trip public.trips;
begin
  select * into v_trip from public.trips where id = p_trip_id for update;
  if not found or not (
    public.can_delete(v_trip)
    or (
      p_deleted
      and v_trip.created_by = (select auth.uid())
      and not v_trip.locked
      and not exists (select 1 from public.expenses where trip_id = p_trip_id)
    )
  ) then
    raise exception 'You cannot delete this list.' using errcode = '42501';
  end if;
  if v_trip.deleted and not p_deleted and not v_trip.settled then
    perform private.require_room_for_trip(v_trip.created_by);
  end if;
  update public.trips set deleted = p_deleted where id = p_trip_id;
end;
$$;

create function public.erase_trips(p_trip_ids uuid[])
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_trip_ids uuid[];
begin
  if not private.is_admin() then
    raise exception 'Only an admin can empty the trash.' using errcode = '42501';
  end if;
  select array_agg(id) into v_trip_ids from (
    select id from public.trips where id = any (p_trip_ids) and deleted for update
  ) as locked;
  -- Expenses go first, because they refer to the people on the list.
  delete from public.expenses where trip_id = any (v_trip_ids);
  delete from public.trips where id = any (v_trip_ids);
end;
$$;

-- The app gives a new expense its id, with version 0, and sends it until there is
-- an answer. Sending it more than once adds it once.
create function public.save_expense(
  p_expense_id uuid,
  p_trip_id uuid,
  p_payer_id uuid,
  p_cents integer,
  p_description text,
  p_expense_date date,
  p_shares jsonb,
  p_in_percent boolean default false,
  p_version integer default null
)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_expense public.expenses;
  v_expense_id uuid := p_expense_id;
begin
  -- A new expense with the id that the app gave it. If the answer never reached
  -- the phone, the app sends it again. The log also knows deleted expenses. This goes
  -- first, because the list can be settled in the meantime.
  if p_version = 0 and exists (
    select 1 from public.trip_log
    where trip_id = p_trip_id and expense_id = p_expense_id and user_id = auth.uid() and kind = 'added'
  ) then
    return p_expense_id;
  end if;

  perform private.require_member(p_trip_id, true);

  if p_cents is distinct from (
    select sum(share.cents) from jsonb_to_recordset(p_shares) as share (cents integer)
  ) then
    raise exception 'The shares do not add up to the amount.' using errcode = '23514';
  end if;

  if p_in_percent and 10000 is distinct from (
    select sum(share.times) from jsonb_to_recordset(p_shares) as share (times integer)
  ) then
    raise exception 'The percentages do not add up to 100.' using errcode = '23514';
  end if;

  if v_expense_id is null or p_version = 0 then
    insert into public.expenses
      (id, trip_id, payer_id, cents, description, expense_date, in_percent, created_by)
    values (
      coalesce(v_expense_id, gen_random_uuid()), p_trip_id, p_payer_id, p_cents,
      btrim(p_description), p_expense_date, p_in_percent, auth.uid()
    )
    returning id into v_expense_id;
  else
    select * into v_expense from public.expenses
    where id = v_expense_id and trip_id = p_trip_id;
    if not found then
      raise exception 'This expense does not exist.' using errcode = 'P0002';
    end if;
    if not public.can_edit(v_expense) then
      raise exception 'Someone else entered this expense.' using errcode = '42501';
    end if;
    -- Without a version, the app is older than this check.
    if p_version <> v_expense.version then
      raise exception 'Someone else changed this expense.' using errcode = 'DL002';
    end if;
    update public.expenses
    set payer_id = p_payer_id,
        cents = p_cents,
        description = btrim(p_description),
        expense_date = p_expense_date,
        in_percent = p_in_percent,
        version = version + 1
    where id = v_expense_id;
    delete from public.expense_shares where expense_id = v_expense_id;
  end if;

  insert into public.expense_shares (expense_id, trip_id, user_id, times, cents)
  select v_expense_id, p_trip_id, share.user_id, share.times, share.cents
  from jsonb_to_recordset(p_shares) as share (user_id uuid, times integer, cents integer);
  return v_expense_id;
end;
$$;

create function public.delete_expense(p_expense_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_expense public.expenses;
begin
  select * into v_expense from public.expenses where id = p_expense_id;
  perform private.require_member(v_expense.trip_id, true);
  if not public.can_edit(v_expense) then
    raise exception 'Someone else entered this expense.' using errcode = '42501';
  end if;
  delete from public.expenses where id = p_expense_id;
end;
$$;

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

create function public.stop_edit(p_expense_id uuid)
returns void
language sql security definer set search_path = ''
as $$
  delete from public.expense_editors where expense_id = p_expense_id and user_id = auth.uid();
$$;

-- What the app calls: date polls ---------------------------------------------

-- The dates of a poll are chosen once, when it is made.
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
  if coalesce(cardinality(p_days), 0) not between 1 and 100 then
    raise exception 'Choose between 1 and 100 dates.' using errcode = '23514';
  end if;
  insert into public.poll_dates (poll_id, day, days)
  select v_poll_id, choice.day, coalesce(choice.length, 1)
  from unnest(p_days, p_lengths) as choice (day, length)
  where choice.day is not null
  on conflict do nothing;
  return v_poll_id;
end;
$$;

create function public.update_poll(
  p_poll_id uuid, p_name text, p_add_ids uuid[], p_remove_ids uuid[]
)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_poll_member(p_poll_id);
  if (select locked from public.polls where id = p_poll_id) then
    raise exception 'This poll is locked.' using errcode = 'P0001';
  end if;
  update public.polls set name = coalesce(btrim(p_name), name) where id = p_poll_id;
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
declare
  v_poll public.polls;
begin
  select * into v_poll from public.polls where id = p_poll_id for update;
  if not found or not (
    private.is_admin()
    or (
      p_deleted
      and v_poll.created_by = (select auth.uid())
      and not v_poll.locked
      and not exists (select 1 from public.poll_answers where poll_id = p_poll_id)
    )
  ) then
    raise exception 'You cannot delete this poll.' using errcode = '42501';
  end if;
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

-- What the app calls: people, notices and phones -----------------------------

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
  update public.profiles
  set can_use_expenses = case when p_service = 'expenses' then p_enabled else can_use_expenses end,
      can_use_dates = case when p_service = 'dates' then p_enabled else can_use_dates end
  where not is_owner;
end;
$$;

-- Only up to the last one that was on the screen, because a new one can have
-- come in just now. Also clears what is older than two months.
create function public.see_notices(p_last_id bigint)
returns void
language sql security definer set search_path = ''
as $$
  delete from public.notices
  where user_id = auth.uid() and seen and at < now() - interval '60 days';
  update public.notices set seen = true
  where user_id = auth.uid() and id <= p_last_id and not seen;
$$;

-- For the current person only.
create function public.set_push_kind(p_kind text, p_enabled boolean)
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

create function public.remove_push_phone(p_endpoint text)
returns void
language sql security definer set search_path = ''
as $$
  delete from public.push_phones where endpoint = p_endpoint and user_id = auth.uid();
$$;

-- What a visitor can call ----------------------------------------------------

-- Lets the scheduled GitHub Action run a query, so Supabase does not pause the
-- project. It reveals nothing.
create function public.ping()
returns boolean
language sql stable set search_path = ''
as $$ select true $$;

-- What to send for a job, once. Knowing the random number is the permission.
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

-- Triggers -------------------------------------------------------------------

create trigger create_profile after insert on auth.users
  for each row execute function private.create_profile();

create trigger tell_changed after insert or update or delete on public.profiles
  for each statement execute function private.tell_changed();

create trigger tell_changed after insert or update or delete on public.services
  for each statement execute function private.tell_changed();

create trigger check_access before insert or update or delete on public.trips
  for each statement execute function private.check_access('expenses');
create trigger log_trip after insert or update on public.trips
  for each row execute function private.log_trip();
create trigger notify after update on public.trips
  for each row execute function private.notify_trip();
create trigger tell_changed after insert or update or delete on public.trips
  for each statement execute function private.tell_changed();

create trigger check_access before insert or update or delete on public.trip_members
  for each statement execute function private.check_access('expenses');
create trigger log_added_members after insert on public.trip_members
  referencing new table as changed
  for each statement execute function private.log_members();
create trigger log_removed_members after delete on public.trip_members
  referencing old table as changed
  for each statement execute function private.log_members();
create trigger notify_added after insert on public.trip_members
  referencing new table as changed
  for each statement execute function private.notify_trip_members();
create trigger notify_removed after delete on public.trip_members
  referencing old table as changed
  for each statement execute function private.notify_trip_members();
create trigger tell_changed after insert or update or delete on public.trip_members
  for each statement execute function private.tell_changed();

create trigger check_access before insert or update or delete on public.expenses
  for each statement execute function private.check_access('expenses');
create trigger log_expense after insert or update or delete on public.expenses
  for each row execute function private.log_expense();
create trigger not_ready_anymore after insert on public.expenses
  for each row execute function private.not_ready_anymore();
create trigger tell_changed after insert or update or delete on public.expenses
  for each statement execute function private.tell_changed();

create trigger check_access before insert or update or delete on public.expense_shares
  for each statement execute function private.check_access('expenses');
create trigger log_shares after insert on public.expense_shares
  referencing new table as changed
  for each statement execute function private.log_shares();
create trigger notify after insert on public.expense_shares
  referencing new table as added
  for each statement execute function private.notify_expense();

-- Tells the others only when someone starts or stops, not each time in between.
-- For each row, because going on is also an insert that finds the row there.
create trigger tell_changed after insert or delete on public.expense_editors
  for each row execute function private.tell_changed();
create trigger tell_taken_over after update on public.expense_editors
  for each row when (old.user_id <> new.user_id or old.until < now())
  execute function private.tell_changed();

create trigger check_access before insert or update or delete on public.polls
  for each statement execute function private.check_access('dates');
create trigger notify after update on public.polls
  for each row when (new.deleted and not old.deleted)
  execute function private.notify_poll();
create trigger tell_changed after insert or update or delete on public.polls
  for each statement execute function private.tell_changed();

create trigger check_access before insert or update or delete on public.poll_members
  for each statement execute function private.check_access('dates');
create trigger notify_added after insert on public.poll_members
  referencing new table as changed
  for each statement execute function private.notify_poll_members();
create trigger notify_removed after delete on public.poll_members
  referencing old table as changed
  for each statement execute function private.notify_poll_members();
create trigger tell_changed after insert or update or delete on public.poll_members
  for each statement execute function private.tell_changed();

create trigger check_access before insert or update or delete on public.poll_dates
  for each statement execute function private.check_access('dates');
create trigger tell_changed after insert or update or delete on public.poll_dates
  for each statement execute function private.tell_changed();

create trigger check_access before insert or update or delete on public.poll_answers
  for each statement execute function private.check_access('dates');
create trigger tell_changed after insert or update or delete on public.poll_answers
  for each statement execute function private.tell_changed();

create trigger start_push after insert on public.notices
  referencing new table as added
  for each statement execute function private.start_push();

-- Who can read what ----------------------------------------------------------

-- The app gets no rights that are not given here.
revoke all on all tables in schema public from anon, authenticated;
grant select on
  public.profiles, public.services, public.trips, public.trip_members, public.expenses,
  public.expense_shares, public.expense_editors, public.trip_log, public.polls, public.poll_members,
  public.poll_dates, public.poll_answers, public.notices, public.push_kinds
to authenticated;
grant update (display_name) on public.profiles to authenticated;

alter table public.profiles enable row level security;
alter table public.services enable row level security;
alter table public.trips enable row level security;
alter table public.trip_members enable row level security;
alter table public.expenses enable row level security;
alter table public.expense_shares enable row level security;
alter table public.expense_editors enable row level security;
alter table public.polls enable row level security;
alter table public.poll_members enable row level security;
alter table public.poll_dates enable row level security;
alter table public.poll_answers enable row level security;
alter table public.notices enable row level security;
alter table public.trip_log enable row level security;
alter table public.push_kinds enable row level security;
alter table public.push_phones enable row level security;

create policy "Friends can see each other's names" on public.profiles
  for select to authenticated using (true);

create policy "Friends can change their own name" on public.profiles
  for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "Friends can see which services are on" on public.services
  for select to authenticated using (true);

create policy "Friends can see all lists" on public.trips
  for select to authenticated using (true);

create policy "Friends can see who is on a list" on public.trip_members
  for select to authenticated using (true);

create policy "Members and admins can see expenses" on public.expenses
  for select to authenticated
  using ((select private.is_admin()) or trip_id = any (array(select private.my_trip_ids())));

create policy "Members and admins can see shares" on public.expense_shares
  for select to authenticated
  using ((select private.is_admin()) or trip_id = any (array(select private.my_trip_ids())));

create policy "Members and admins can see the log" on public.trip_log
  for select to authenticated
  using ((select private.is_admin()) or trip_id = any (array(select private.my_trip_ids())));

create policy "Members and admins can see who is busy" on public.expense_editors
  for select to authenticated
  using (
    (select private.can_use('expenses'))
    and ((select private.is_admin()) or private.is_trip_member(trip_id))
  );

create policy "Friends can see all polls" on public.polls
  for select to authenticated using (true);

create policy "Friends can see who is on a poll" on public.poll_members
  for select to authenticated using (true);

create policy "Members and admins can see poll dates" on public.poll_dates
  for select to authenticated
  using ((select private.is_admin()) or poll_id = any (array(select private.my_poll_ids())));

create policy "Members and admins can see answers" on public.poll_answers
  for select to authenticated
  using ((select private.is_admin()) or poll_id = any (array(select private.my_poll_ids())));

create policy "Everyone sees their own notices" on public.notices
  for select to authenticated
  using (
    user_id = (select auth.uid())
    and (trip_id is null or (select private.can_use('expenses')))
    and (poll_id is null or (select private.can_use('dates')))
  );

create policy "Everyone sees their own choices" on public.push_kinds
  for select to authenticated using (user_id = (select auth.uid()));

-- These rules come on top of the others.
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

-- Only someone who is logged in can listen, and nobody can send.
create policy "Hear that something changed" on realtime.messages
  for select to authenticated
  using (extension = 'broadcast' and (select realtime.topic()) = 'changes');

-- Who can call what ----------------------------------------------------------

-- This is only about the functions above. A new one needs its own lines.
revoke execute on all functions in schema public, private from public, anon, authenticated;

grant execute on function
  private.as_member(),
  private.is_admin(),
  private.can_use(text),
  private.is_trip_member(uuid),
  private.my_trip_ids(),
  private.my_poll_ids(),
  public.can_edit(expenses),
  public.can_delete(trips),
  public.create_trip(text, uuid[], boolean),
  public.update_trip(uuid, text, uuid[], uuid[]),
  public.join_trip(uuid),
  public.set_ready(uuid, boolean),
  public.set_trip_locked(uuid, boolean),
  public.set_trip_settled(uuid, boolean),
  public.set_trip_deleted(uuid, boolean),
  public.erase_trips(uuid[]),
  public.save_expense(uuid, uuid, uuid, integer, text, date, jsonb, boolean, integer),
  public.delete_expense(uuid),
  public.start_edit(uuid),
  public.stop_edit(uuid),
  public.create_poll(text, date[], uuid[], boolean, integer[]),
  public.update_poll(uuid, text, uuid[], uuid[]),
  public.join_poll(uuid),
  public.answer_poll(uuid, date, boolean, text),
  public.pick_poll_date(uuid, date),
  public.set_poll_locked(uuid, boolean),
  public.set_poll_deleted(uuid, boolean),
  public.erase_polls(uuid[]),
  public.set_access(uuid, text, boolean),
  public.set_service_enabled(text, boolean),
  public.see_notices(bigint),
  public.set_push_kind(text, boolean),
  public.save_push_phone(text, text, text),
  public.remove_push_phone(text),
  public.ping()
to authenticated;

-- A visitor can only keep the database awake. The Edge Function `push` is also a
-- visitor, and has a secret number.
grant execute on function
  public.ping(),
  public.collect_push(uuid),
  public.forget_push_phones(uuid, text[])
to anon;

-- Users who were added before this file was applied.
insert into public.profiles (id, display_name)
select id, coalesce(nullif(left(split_part(email, '@', 1), 60), ''), 'Vriend')
from auth.users;
