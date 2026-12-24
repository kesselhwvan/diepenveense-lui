-- Tables, functions and security rules for the date picker ("datumprikker").
--
-- Every logged-in friend can see every date poll, add dates to it, and answer
-- yes or no for themselves. The app can only read the tables; all changes go
-- through the functions below.

create table public.polls (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 60),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.poll_dates (
  poll_id uuid not null references public.polls (id) on delete cascade,
  day date not null,
  primary key (poll_id, day)
);

create table public.poll_answers (
  poll_id uuid not null,
  day date not null,
  user_id uuid not null references public.profiles (id) on delete cascade,
  available boolean not null,
  primary key (poll_id, day, user_id),
  foreign key (poll_id, day) references public.poll_dates (poll_id, day) on delete cascade
);
create index on public.poll_answers (user_id);

alter table public.polls enable row level security;
alter table public.poll_dates enable row level security;
alter table public.poll_answers enable row level security;

revoke all on public.polls, public.poll_dates, public.poll_answers from anon, authenticated;
grant select on public.polls, public.poll_dates, public.poll_answers to authenticated;

create policy "Friends can see all polls" on public.polls
  for select to authenticated using (true);
create policy "Friends can see all poll dates" on public.poll_dates
  for select to authenticated using (true);
create policy "Friends can see all answers" on public.poll_answers
  for select to authenticated using (true);

-- Dates that are already in the poll stay as they are, with their answers.
create function public.add_poll_dates(p_poll_id uuid, p_days date[])
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Log in first.' using errcode = '42501';
  end if;
  if coalesce(cardinality(p_days), 0) not between 1 and 100 then
    raise exception 'Choose between 1 and 100 dates.' using errcode = '23514';
  end if;
  insert into public.poll_dates (poll_id, day)
  select p_poll_id, day from unnest(p_days) as day
  on conflict do nothing;
end;
$$;

create function public.create_poll(p_name text, p_days date[])
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_poll_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Log in first.' using errcode = '42501';
  end if;
  insert into public.polls (name, created_by)
  values (btrim(p_name), auth.uid())
  returning id into v_poll_id;
  perform public.add_poll_dates(v_poll_id, p_days);
  return v_poll_id;
end;
$$;

-- Always answers for the current user, never for someone else.
create function public.answer_poll(p_poll_id uuid, p_day date, p_available boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Log in first.' using errcode = '42501';
  end if;
  insert into public.poll_answers (poll_id, day, user_id, available)
  values (p_poll_id, p_day, auth.uid(), p_available)
  on conflict (poll_id, day, user_id) do update set available = excluded.available;
end;
$$;

revoke execute on function
  public.add_poll_dates(uuid, date[]),
  public.create_poll(text, date[]),
  public.answer_poll(uuid, date, boolean)
from public, anon;
grant execute on function
  public.add_poll_dates(uuid, date[]),
  public.create_poll(text, date[]),
  public.answer_poll(uuid, date, boolean)
to authenticated;
