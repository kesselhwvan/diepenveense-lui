-- The dates of a poll are chosen once, when it is made. Nobody can add or delete
-- them after that, and saying yes to all that is left is gone too.
create or replace function public.create_poll(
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

drop function public.add_poll_dates(uuid, date[], integer[]);
drop function public.delete_poll_date(uuid, date);
drop function public.answer_rest(uuid);
drop trigger forget_picked on public.poll_dates;
drop function private.forget_picked();
