-- Checks that makers can delete what they made, but only while it is empty.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(17);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000ad', 'anna@example.com'),
  ('00000000-0000-0000-0000-0000000000bd', 'bram@example.com');
create function pg_temp.person(p_letter text) returns uuid language sql as $$
  select ('00000000-0000-0000-0000-0000000000' || p_letter || 'd')::uuid;
$$;
create function pg_temp.log_in(p_letter text) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', pg_temp.person(p_letter), 'role', 'authenticated')::text, true);
$$;
create function pg_temp.trip() returns uuid language sql as $$ select current_setting('test.trip')::uuid $$;
create function pg_temp.poll() returns uuid language sql as $$ select current_setting('test.poll')::uuid $$;

set local role authenticated;
select pg_temp.log_in('a');
select set_config('test.trip', create_trip('Fout', array[pg_temp.person('b')])::text, true);
select set_config('test.poll', create_poll('Fout', '{2027-01-09}', array[pg_temp.person('b')])::text, true);

select pg_temp.log_in('b');
select throws_ok('select set_trip_deleted(pg_temp.trip(), true)', '42501', null,
  'someone else on an empty list cannot delete it');
select throws_ok('select set_poll_deleted(pg_temp.poll(), true)', '42501', null,
  'someone else on an empty poll cannot delete it');

-- As long as there is something in it, the maker cannot either.
select set_config('test.expense', save_expense(null, pg_temp.trip(), pg_temp.person('b'), 100, 'Bier',
  '2027-01-01', jsonb_build_array(jsonb_build_object(
    'user_id', pg_temp.person('b'), 'times', 1, 'cents', 100)))::text, true);
select pg_temp.log_in('a');
select throws_ok('select set_trip_deleted(pg_temp.trip(), true)', '42501', null,
  'the maker cannot delete a list with an expense');
select delete_expense(current_setting('test.expense')::uuid);
select set_trip_locked(pg_temp.trip(), true);
select throws_ok('select set_trip_deleted(pg_temp.trip(), true)', '42501', null,
  'the maker cannot delete an empty list that is locked');
select set_trip_locked(pg_temp.trip(), false);
select lives_ok('select set_trip_deleted(pg_temp.trip(), true)', 'the maker can delete an empty list');
select ok((select deleted from trips), 'it is in the trash');
select throws_ok('select set_trip_deleted(pg_temp.trip(), false)', '42501', null,
  'the maker cannot put it back');
select throws_ok('select erase_trips(array[pg_temp.trip()])', '42501', null,
  'nor delete it for good');

select set_poll_locked(pg_temp.poll(), true);
select throws_ok('select set_poll_deleted(pg_temp.poll(), true)', '42501', null,
  'the maker cannot delete an empty poll that is locked');
select set_poll_locked(pg_temp.poll(), false);
select lives_ok('select set_poll_deleted(pg_temp.poll(), true)', 'the maker can delete an empty poll');
select ok((select deleted from polls), 'it is in the trash');
select throws_ok('select set_poll_deleted(pg_temp.poll(), false)', '42501', null,
  'the maker cannot put it back');
select set_config('test.poll', create_poll('Goed', '{2027-01-09}', array[pg_temp.person('b')])::text, true);
select pg_temp.log_in('b');
select answer_poll(pg_temp.poll(), '2027-01-09', false);
select pg_temp.log_in('a');
select throws_ok('select set_poll_deleted(pg_temp.poll(), true)', '42501', null,
  'the maker cannot delete a poll with an answer');

-- An admin can always delete, also what is locked and has something in it.
select set_config('test.trip', create_trip('Dicht', array[pg_temp.person('b')])::text, true);
select set_trip_locked(pg_temp.trip(), true);
select set_poll_locked(pg_temp.poll(), true);
reset role;
update profiles set is_admin = true where id = pg_temp.person('b');
set local role authenticated;
select pg_temp.log_in('b');
select lives_ok('select set_trip_deleted(pg_temp.trip(), true)', 'an admin can delete a locked list');
select lives_ok('select set_poll_deleted(pg_temp.poll(), true)', 'and a locked poll');

set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select throws_ok('select set_trip_deleted(pg_temp.trip(), true)', '42501', null, 'a visitor cannot delete a list');
select throws_ok('select set_poll_deleted(pg_temp.poll(), true)', '42501', null, 'a visitor cannot delete a poll');

select * from finish();
rollback;
