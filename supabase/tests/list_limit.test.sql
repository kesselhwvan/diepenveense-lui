-- Checks that at most ten lists are open at the same time.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(12);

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
  'ten lists can be open');
select throws_ok($$ select create_trip('Lijst 11', '{}') $$, 'DL001', null, 'the eleventh is refused');
select pg_temp.log_in('d');
select throws_ok($$ select create_trip('Lijst 11', '{}') $$, 'DL001', null,
  'the limit counts the lists of everyone together');

-- Settling makes room, and reopening needs room.
select pg_temp.log_in('a');
select set_trip_settled(pg_temp.trip('Lijst 1'), true);
select lives_ok($$ select create_trip('Lijst 11', '{}') $$, 'a settled list does not count');
select throws_ok($$ select set_trip_settled(pg_temp.trip('Lijst 1'), false) $$, 'DL001', null,
  'a settled list cannot be reopened as the eleventh');
select lives_ok($$ select set_trip_settled(pg_temp.trip('Lijst 2'), false) $$,
  'saying that an open list is open changes nothing');

-- Deleting makes room, and restoring needs room.
select pg_temp.log_in('d');
select set_trip_deleted(pg_temp.trip('Lijst 2'), true);
select lives_ok($$ select set_trip_settled(pg_temp.trip('Lijst 1'), false) $$,
  'a list in the trash does not count');
select throws_ok($$ select set_trip_deleted(pg_temp.trip('Lijst 2'), false) $$, 'DL001', null,
  'a list cannot be restored as the eleventh');
select set_trip_settled(pg_temp.trip('Lijst 3'), true);
select set_trip_deleted(pg_temp.trip('Lijst 3'), true);
select lives_ok($$ select create_trip('Lijst 12', '{}') $$, 'there is room again');
select lives_ok($$ select set_trip_deleted(pg_temp.trip('Lijst 3'), false) $$,
  'a settled list can always be restored');
select is((select count(*)::int from trips where not settled and not deleted), 10,
  'there are never more than ten');

select throws_ok('select private.require_room_for_trip()', '42501', null,
  'the check itself cannot be called');

select * from finish();
rollback;
