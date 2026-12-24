-- Checks that everyone can have at most ten open lists that they made, and that
-- only admins can reopen a settled list.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(14);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a4', 'anna@example.com'),
  ('00000000-0000-0000-0000-0000000000d4', 'daan@example.com');
update profiles set is_admin = true where id = '00000000-0000-0000-0000-0000000000d4';

create function pg_temp.log_in(p_letter text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object(
    'sub', '00000000-0000-0000-0000-0000000000' || p_letter || '4', 'role', 'authenticated')::text, true);
$$;
create function pg_temp.trip(p_name text) returns uuid language sql as $$
  select id from trips where name = p_name;
$$;

set local role authenticated;
select pg_temp.log_in('a');
select lives_ok($$ select create_trip('Lijst ' || n, '{}') from generate_series(1, 10) as n $$,
  'one person can have ten open lists');
select throws_ok($$ select create_trip('Lijst 11', '{}') $$, 'DL001', null, 'the eleventh is refused');
select pg_temp.log_in('d');
select lives_ok($$ select create_trip('Van Daan', array[auth.uid()]) $$, 'someone else still has room');

-- Settling makes room. Reopening needs an admin, and room for who made the list.
select pg_temp.log_in('a');
select set_trip_settled(pg_temp.trip('Lijst 1'), true);
select lives_ok($$ select create_trip('Lijst 11', '{}') $$, 'a settled list does not count');
select throws_ok($$ select set_trip_settled(pg_temp.trip('Lijst 1'), false) $$, '42501', null,
  'a member who is not an admin cannot reopen');
select pg_temp.log_in('d');
select throws_ok($$ select set_trip_settled(pg_temp.trip('Lijst 1'), false) $$, 'DL001', null,
  'an admin cannot reopen a list as the eleventh of who made it');
select lives_ok($$ select set_trip_settled(pg_temp.trip('Lijst 2'), false) $$,
  'saying that an open list is open changes nothing');

-- Deleting makes room, and restoring needs room.
select set_trip_deleted(pg_temp.trip('Lijst 2'), true);
select lives_ok($$ select set_trip_settled(pg_temp.trip('Lijst 1'), false) $$,
  'a list in the trash does not count');
select throws_ok($$ select set_trip_deleted(pg_temp.trip('Lijst 2'), false) $$, 'DL001', null,
  'a list cannot be restored as the eleventh');
select set_trip_settled(pg_temp.trip('Lijst 3'), true);
select set_trip_deleted(pg_temp.trip('Lijst 3'), true);
select pg_temp.log_in('a');
select lives_ok($$ select create_trip('Lijst 12', '{}') $$, 'there is room again');
select pg_temp.log_in('d');
select lives_ok($$ select set_trip_deleted(pg_temp.trip('Lijst 3'), false) $$,
  'a settled list can always be restored');
select is(
  (select count(*)::int from trips where name like 'Lijst%' and not settled and not deleted), 10,
  'there are never more than ten');

select throws_ok('select private.require_room_for_trip(auth.uid())', '42501', null,
  'the check itself cannot be called');
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select throws_ok($$ select set_trip_settled(null, false) $$, '42501', null, 'a visitor cannot reopen');

select * from finish();
rollback;
