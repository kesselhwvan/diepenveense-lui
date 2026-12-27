-- Checks that an admin who uses the app as a regular user has no admin rights.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(18);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000af', 'anna@example.com'),
  ('00000000-0000-0000-0000-0000000000bf', 'bram@example.com');
-- Anna is the owner.
update profiles set is_admin = true, is_owner = true where id = '00000000-0000-0000-0000-0000000000af';
create function pg_temp.log_in(p_letter text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object(
    'sub', '00000000-0000-0000-0000-0000000000' || p_letter || 'f', 'role', 'authenticated')::text, true);
$$;
create function pg_temp.as_member(p_value text) returns void language sql as $$
  select set_config('request.headers', json_build_object('x-as-member', p_value)::text, true);
$$;

set local role authenticated;
select pg_temp.log_in('b');
select set_config('test.trip', create_trip('Van Bram', '{}')::text, true);
select set_config('test.trash', create_trip('Weg', '{}')::text, true);
select save_expense(null, current_setting('test.trip')::uuid, '00000000-0000-0000-0000-0000000000bf',
  100, 'Koffie', '2026-01-01',
  '[{"user_id": "00000000-0000-0000-0000-0000000000bf", "times": 1, "cents": 100}]');

select pg_temp.log_in('a');
select set_trip_deleted(current_setting('test.trash')::uuid, true);
select is((select count(*)::int from expenses), 1, 'an admin sees the expenses of every list');

select pg_temp.as_member('1');
select is((select count(*)::int from expenses), 0, 'as a regular user not');
select is((select count(*)::int from trip_log), 0, 'nor the log');
select throws_ok($$ select set_access('00000000-0000-0000-0000-0000000000bf', 'dates', false) $$,
  '42501', null, 'cannot change access');
select throws_ok($$ select set_service_enabled('dates', false) $$, '42501', null, 'nor services');
select throws_ok($$ select erase_trips(array[current_setting('test.trash')::uuid]) $$,
  '42501', null, 'nor empty the trash');
select throws_ok($$ select set_trip_deleted(current_setting('test.trip')::uuid, true) $$,
  '42501', null, 'nor delete the list of someone else');
select throws_ok($$ select set_trip_locked(current_setting('test.trip')::uuid, true) $$,
  '42501', null, 'nor lock it');
select lives_ok($$ select create_trip('Eigen', '{}') $$, 'can make a list');
select is((select is_admin and is_owner from profiles
  where id = '00000000-0000-0000-0000-0000000000af'), true, 'and is still the owner');

select pg_temp.as_member('0');
select is((select count(*)::int from expenses), 1, 'another value changes nothing');
select set_config('request.headers', '{}', true);
select is((select count(*)::int from expenses), 1, 'all rights are back without the header');

select set_service_enabled('expenses', false);
select is((select count(*)::int from trips where name = 'Van Bram'), 1, 'the owner sees a service that is off');
select pg_temp.as_member('1');
select is((select count(*)::int from trips), 0, 'as a regular user not');
select set_config('request.headers', '', true);
select set_service_enabled('expenses', true);

select pg_temp.log_in('b');
select is((select count(*)::int from expenses), 1, 'a friend sees the own list');
select pg_temp.as_member('0');
select is(private.is_admin(), false, 'the header makes nobody an admin');
select pg_temp.as_member('1');
select is(private.is_admin(), false, 'whatever it says');
select is((select count(*)::int from expenses), 1, 'and takes nothing away from a friend');

select * from finish();
rollback;
