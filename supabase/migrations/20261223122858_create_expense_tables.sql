-- Tables, functions and security rules for profiles and cost splitting.
--
-- Every logged-in friend can see all lists ("trips") and who is on them, and can
-- join a list without approval. Only members can see a list's expenses, change
-- it, or add other people.
--
-- The app can only read the tables. All changes go through the functions below,
-- so the rules hold whatever the app sends.

create schema private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- Tables ---------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 60)
);

create table public.trips (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 60),
  created_by uuid references public.profiles (id) on delete set null,
  settled boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.trip_members (
  trip_id uuid not null references public.trips (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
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
  unique (id, trip_id),
  -- Someone who paid cannot be removed from the list.
  foreign key (trip_id, payer_id) references public.trip_members (trip_id, user_id)
);
create index on public.expenses (trip_id, payer_id);

create table public.expense_shares (
  expense_id uuid not null,
  trip_id uuid not null,
  user_id uuid not null,
  -- How many times this person counts, such as 2 for two drinks.
  times integer not null check (times between 1 and 1000),
  cents integer not null check (cents >= 0),
  primary key (expense_id, user_id),
  foreign key (expense_id, trip_id) references public.expenses (id, trip_id) on delete cascade,
  -- Someone who shares an expense cannot be removed from the list.
  foreign key (trip_id, user_id) references public.trip_members (trip_id, user_id)
);
create index on public.expense_shares (trip_id, user_id);

-- Reading --------------------------------------------------------------------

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

alter table public.profiles enable row level security;
alter table public.trips enable row level security;
alter table public.trip_members enable row level security;
alter table public.expenses enable row level security;
alter table public.expense_shares enable row level security;

revoke all on public.profiles, public.trips, public.trip_members,
  public.expenses, public.expense_shares from anon, authenticated;
grant select on public.profiles, public.trips, public.trip_members,
  public.expenses, public.expense_shares to authenticated;
grant update (display_name) on public.profiles to authenticated;

create policy "Friends can see each other's names" on public.profiles
  for select to authenticated using (true);
create policy "Friends can change their own name" on public.profiles
  for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy "Friends can see all lists" on public.trips
  for select to authenticated using (true);
create policy "Friends can see who is on a list" on public.trip_members
  for select to authenticated using (true);
create policy "Members can see expenses" on public.expenses
  for select to authenticated using (private.is_trip_member(trip_id));
create policy "Members can see shares" on public.expense_shares
  for select to authenticated using (private.is_trip_member(trip_id));

-- Changing -------------------------------------------------------------------

-- Stops unless the current user is a member. Locks the list until the change is
-- done, so nobody can settle it halfway through.
create function private.require_member(p_trip_id uuid, p_must_be_open boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_settled boolean;
begin
  select settled into v_settled from public.trips where id = p_trip_id for update;
  if v_settled is null or not private.is_trip_member(p_trip_id) then
    raise exception 'You are not a member of this list.' using errcode = '42501';
  end if;
  if p_must_be_open and v_settled then
    raise exception 'This list is settled.' using errcode = 'P0001';
  end if;
end;
$$;

-- The creator always becomes a member.
create function public.create_trip(p_name text, p_member_ids uuid[])
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_trip_id uuid;
begin
  if v_user_id is null then
    raise exception 'Log in first.' using errcode = '42501';
  end if;
  insert into public.trips (name, created_by)
  values (btrim(p_name), v_user_id)
  returning id into v_trip_id;

  insert into public.trip_members (trip_id, user_id)
  select v_trip_id, member_id
  from unnest(array_append(p_member_ids, v_user_id)) as member_id
  on conflict do nothing;
  return v_trip_id;
end;
$$;

-- Any friend can put themselves on a list that is not settled.
create function public.join_trip(p_trip_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_settled boolean;
begin
  if auth.uid() is null then
    raise exception 'Log in first.' using errcode = '42501';
  end if;
  select settled into v_settled from public.trips where id = p_trip_id for update;
  if v_settled is null then
    raise exception 'This list does not exist.' using errcode = 'P0002';
  end if;
  if v_settled then
    raise exception 'This list is settled.' using errcode = 'P0001';
  end if;
  insert into public.trip_members (trip_id, user_id)
  values (p_trip_id, auth.uid())
  on conflict do nothing;
end;
$$;

-- Adds and removes separately, so someone who joins while another person is
-- editing the list is not removed by accident.
create function public.update_trip(
  p_trip_id uuid,
  p_name text,
  p_add_ids uuid[],
  p_remove_ids uuid[]
)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_member(p_trip_id, true);
  if auth.uid() = any (p_remove_ids) then
    raise exception 'You cannot remove yourself.' using errcode = 'P0001';
  end if;
  update public.trips set name = btrim(p_name) where id = p_trip_id;
  delete from public.trip_members
  where trip_id = p_trip_id and user_id = any (p_remove_ids);
  insert into public.trip_members (trip_id, user_id)
  select p_trip_id, member_id from unnest(p_add_ids) as member_id
  on conflict do nothing;
end;
$$;

create function public.set_trip_settled(p_trip_id uuid, p_settled boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_member(p_trip_id, false);
  update public.trips set settled = p_settled where id = p_trip_id;
end;
$$;

-- Adds an expense, or changes one if p_expense_id is given.
-- p_shares looks like [{"user_id": "...", "times": 1, "cents": 250}].
create function public.save_expense(
  p_expense_id uuid,
  p_trip_id uuid,
  p_payer_id uuid,
  p_cents integer,
  p_description text,
  p_expense_date date,
  p_shares jsonb
)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_expense_id uuid := p_expense_id;
begin
  perform private.require_member(p_trip_id, true);

  if p_cents is distinct from (
    select sum(share.cents) from jsonb_to_recordset(p_shares) as share (cents integer)
  ) then
    raise exception 'The shares do not add up to the amount.' using errcode = '23514';
  end if;

  if v_expense_id is null then
    insert into public.expenses (trip_id, payer_id, cents, description, expense_date)
    values (p_trip_id, p_payer_id, p_cents, btrim(p_description), p_expense_date)
    returning id into v_expense_id;
  else
    update public.expenses
    set payer_id = p_payer_id,
        cents = p_cents,
        description = btrim(p_description),
        expense_date = p_expense_date
    where id = v_expense_id and trip_id = p_trip_id;
    if not found then
      raise exception 'This expense does not exist.' using errcode = 'P0002';
    end if;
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
  v_trip_id uuid;
begin
  select trip_id into v_trip_id from public.expenses where id = p_expense_id;
  perform private.require_member(v_trip_id, true);
  delete from public.expenses where id = p_expense_id;
end;
$$;

revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.is_trip_member(uuid) to authenticated;

revoke execute on function
  public.create_trip(text, uuid[]),
  public.join_trip(uuid),
  public.update_trip(uuid, text, uuid[], uuid[]),
  public.set_trip_settled(uuid, boolean),
  public.save_expense(uuid, uuid, uuid, integer, text, date, jsonb),
  public.delete_expense(uuid)
from public, anon;
grant execute on function
  public.create_trip(text, uuid[]),
  public.join_trip(uuid),
  public.update_trip(uuid, text, uuid[], uuid[]),
  public.set_trip_settled(uuid, boolean),
  public.save_expense(uuid, uuid, uuid, integer, text, date, jsonb),
  public.delete_expense(uuid)
to authenticated;

-- Profiles -------------------------------------------------------------------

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
revoke execute on function private.create_profile() from public, anon, authenticated;

create trigger create_profile after insert on auth.users
  for each row execute function private.create_profile();

-- Users who were added before this migration.
insert into public.profiles (id, display_name)
select id, coalesce(nullif(left(split_part(email, '@', 1), 60), ''), 'Vriend')
from auth.users;
