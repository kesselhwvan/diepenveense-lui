-- Checks who can move a list to the trash, and that it cannot change there.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(26);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'anna@example.com'),
  ('00000000-0000-0000-0000-0000000000b1', 'bram@example.com'),
  ('00000000-0000-0000-0000-0000000000c1', 'cas@example.com');
update profiles set is_admin = true where id = '00000000-0000-0000-0000-0000000000c1';

create function pg_temp.log_in(p_letter text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object(
    'sub', '00000000-0000-0000-0000-0000000000' || p_letter || '1', 'role', 'authenticated')::text, true);
$$;
create function pg_temp.trip() returns uuid language sql as $$
  select current_setting('test.trip')::uuid;
$$;

-- Anna makes a list with Bram. Cas is an admin and not on the list.
set local role authenticated;
select pg_temp.log_in('a');
select set_config('test.trip',
  create_trip('Weekend', array['00000000-0000-0000-0000-0000000000b1'::uuid])::text, true);
select ok(not (select can_delete(t) from trips t where id = pg_temp.trip()),
  'the maker does not have the right of an admin');
select save_expense(null, pg_temp.trip(), '00000000-0000-0000-0000-0000000000a1', 10, '', '2026-01-01',
  '[{"user_id":"00000000-0000-0000-0000-0000000000b1","times":1,"cents":10}]');
select throws_ok('select set_trip_deleted(pg_temp.trip(), true)', '42501', null,
  'the maker is refused, because there is an expense');

select pg_temp.log_in('b');
select ok(not (select can_delete(t) from trips t where id = pg_temp.trip()),
  'another member cannot delete');
select throws_ok('select set_trip_deleted(pg_temp.trip(), true)', '42501', null,
  'another member is refused');
select throws_ok('update profiles set is_admin = true', '42501', null,
  'nobody can make themselves an admin');
select throws_ok('update trips set deleted = true', '42501', null,
  'nobody can write to the table directly');

select pg_temp.log_in('c');
select ok((select can_delete(t) from trips t where id = pg_temp.trip()), 'an admin can delete');
select lives_ok('select set_trip_deleted(pg_temp.trip(), true)', 'an admin deletes the list');
select pg_temp.log_in('a');
select ok((select deleted from trips where id = pg_temp.trip()), 'the list is in the trash');
select throws_ok($$ select save_expense(null, pg_temp.trip(), '00000000-0000-0000-0000-0000000000a1', 10, '', '2026-01-01',
  '[{"user_id":"00000000-0000-0000-0000-0000000000a1","times":1,"cents":10}]') $$,
  'P0001', null, 'no expenses can be added in the trash');
select throws_ok($$ select update_trip(pg_temp.trip(), 'x', '{}', '{}') $$, 'P0001', null,
  'a list in the trash cannot be edited');
select throws_ok('select set_trip_settled(pg_temp.trip(), true)', 'P0001', null,
  'a list in the trash cannot be settled');
select pg_temp.log_in('b');
select throws_ok('select set_trip_deleted(pg_temp.trip(), false)', '42501', null,
  'another member cannot put it back');

select pg_temp.log_in('c');
select throws_ok('select join_trip(pg_temp.trip())', 'P0001', null,
  'nobody can join a list in the trash');
select lives_ok('select set_trip_deleted(pg_temp.trip(), false)', 'an admin can put it back');
select ok(not (select deleted from trips where id = pg_temp.trip()), 'the list is back');
select is((select count(*)::int from trip_members where trip_id = pg_temp.trip()), 2,
  'the people are still on it');
select lives_ok('select erase_trips(array[pg_temp.trip()])', 'erasing skips lists outside the trash');
select is((select count(*)::int from trips), 1, 'the list still exists');
select set_trip_deleted(pg_temp.trip(), true);
select pg_temp.log_in('a');
select throws_ok('select erase_trips(array[pg_temp.trip()])', '42501', null,
  'the maker cannot empty the trash');
select pg_temp.log_in('c');
select lives_ok('select erase_trips(array[pg_temp.trip()])', 'an admin empties the trash');
select is((select count(*)::int from trips), 0, 'the list is gone');
select throws_ok('select set_trip_deleted(gen_random_uuid(), true)', '42501', null,
  'an unknown list is refused');

reset role;
select is((select count(*)::int from expenses) + (select count(*)::int from expense_shares)
  + (select count(*)::int from trip_members), 0, 'its people and expenses are gone too');

set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select throws_ok('select set_trip_deleted(pg_temp.trip(), false)', '42501', null,
  'a visitor cannot use the trash');
select throws_ok('select erase_trips(array[pg_temp.trip()])', '42501', null,
  'a visitor cannot empty the trash');

select * from finish();
rollback;
