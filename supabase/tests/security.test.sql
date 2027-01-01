-- Checks the security rules as a logged-out visitor, a non-member and a member.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(38);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'anna@example.com'),
  ('00000000-0000-0000-0000-00000000000b', 'bram@example.com'),
  ('00000000-0000-0000-0000-00000000000c', 'cas@example.com'),
  ('00000000-0000-0000-0000-00000000000d', 'daan@example.com');
select is(
  (select display_name from profiles where id = '00000000-0000-0000-0000-00000000000a'),
  'anna', 'a new user gets a profile');

create function pg_temp.log_in(p_letter text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object(
    'sub', '00000000-0000-0000-0000-00000000000' || p_letter, 'role', 'authenticated')::text, true);
$$;
create function pg_temp.person(p_letter text) returns uuid language sql as $$
  select ('00000000-0000-0000-0000-00000000000' || p_letter)::uuid;
$$;
create function pg_temp.trip() returns uuid language sql as $$
  select current_setting('test.trip')::uuid;
$$;
create function pg_temp.expense() returns uuid language sql as $$
  select current_setting('test.expense')::uuid;
$$;

-- Anna makes a list with Bram.
set local role authenticated;
select pg_temp.log_in('a');
select set_config('test.trip', create_trip(' Weekend ', array[pg_temp.person('b')])::text, true);
select is((select name from trips), 'Weekend', 'the list is made');
select is((select count(*)::int from trip_members), 2, 'the creator is a member automatically');
select set_config('test.expense', save_expense(null, pg_temp.trip(), pg_temp.person('a'), 1000,
  'Bier/wijn 0% 🍺', '2026-01-01',
  '[{"user_id":"00000000-0000-0000-0000-00000000000a","times":1,"cents":334},
    {"user_id":"00000000-0000-0000-0000-00000000000b","times":2,"cents":666}]')::text, true);
select is((select count(*)::int from expense_shares), 2, 'a member can add an expense');
select throws_ok($$ select save_expense(null, pg_temp.trip(), pg_temp.person('a'), 1000, '', '2026-01-01',
  '[{"user_id":"00000000-0000-0000-0000-00000000000a","times":1,"cents":999}]') $$,
  '23514', null, 'shares must add up');
select throws_ok($$ select save_expense(null, pg_temp.trip(), pg_temp.person('a'), 1000, '', '2026-01-01', '[]') $$,
  '23514', null, 'an expense needs shares');
select throws_ok($$ select save_expense(null, pg_temp.trip(), pg_temp.person('d'), 10, '', '2026-01-01',
  '[{"user_id":"00000000-0000-0000-0000-00000000000a","times":1,"cents":10}]') $$,
  '23503', null, 'the payer must be a member');
select throws_ok($$ select save_expense(null, pg_temp.trip(), pg_temp.person('a'), 10, '', '2026-01-01',
  '[{"user_id":"00000000-0000-0000-0000-00000000000d","times":1,"cents":10}]') $$,
  '23503', null, 'everyone who shares must be a member');

-- Logged out.
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select throws_ok('select * from profiles', '42501', null, 'a visitor cannot read names');
select throws_ok('select * from trips', '42501', null, 'a visitor cannot read lists');
select throws_ok('select * from trip_members', '42501', null, 'a visitor cannot read members');
select throws_ok('select * from expenses', '42501', null, 'a visitor cannot read expenses');
select throws_ok('select * from expense_shares', '42501', null, 'a visitor cannot read shares');
select throws_ok($$ select create_trip('x', '{}') $$, '42501', null, 'a visitor cannot make a list');
select throws_ok($$ select join_trip(pg_temp.trip()) $$, '42501', null, 'a visitor cannot join');
select ok(ping(), 'a visitor can run the keep-awake query');

-- Cas is logged in but not a member.
set local role authenticated;
select pg_temp.log_in('c');
select is((select count(*)::int from trips), 1, 'a non-member can see the list');
select is((select count(*)::int from expenses), 0, 'a non-member cannot see expenses');
select is((select count(*)::int from expense_shares), 0, 'a non-member cannot see shares');
select throws_ok($$ select save_expense(null, pg_temp.trip(), pg_temp.person('a'), 10, '', '2026-01-01',
  '[{"user_id":"00000000-0000-0000-0000-00000000000a","times":1,"cents":10}]') $$,
  '42501', null, 'a non-member cannot add an expense');
select throws_ok('select delete_expense(pg_temp.expense())', '42501', null,
  'a non-member cannot delete an expense');
select throws_ok($$ select update_trip(pg_temp.trip(), 'x', '{}', '{}') $$, '42501', null,
  'a non-member cannot change the list');
select throws_ok('select set_trip_settled(pg_temp.trip(), true)', '42501', null,
  'a non-member cannot settle the list');
select throws_ok($$ insert into trip_members values (pg_temp.trip(), pg_temp.person('c')) $$,
  '42501', null, 'nobody can write to the tables directly');
update profiles set display_name = 'x' where id = pg_temp.person('a');
select is((select display_name from profiles where id = pg_temp.person('a')), 'anna',
  'nobody can change another name');

-- Cas joins without approval and adds Daan.
select throws_ok($$ select join_trip('00000000-0000-0000-0000-00000000dead') $$, 'P0002', null,
  'nobody can join a list that does not exist');
select lives_ok('select join_trip(pg_temp.trip())', 'a friend can join a list');
select is((select count(*)::int from expenses), 1, 'after joining, expenses are visible');
select lives_ok($$ select update_trip(pg_temp.trip(), 'Ardennen', array[pg_temp.person('d')], '{}') $$,
  'a new member can add someone else');
select throws_ok($$ select update_trip(pg_temp.trip(), 'Ardennen', '{}', array[pg_temp.person('b')]) $$,
  '23503', null, 'someone in an expense cannot be removed');
select lives_ok($$ select update_trip(pg_temp.trip(), 'Ardennen', '{}', array[pg_temp.person('d')]) $$,
  'someone without expenses can be removed');
select lives_ok($$ select save_expense(pg_temp.expense(), pg_temp.trip(), pg_temp.person('c'), 500, 'Taxi', '2026-01-02',
  '[{"user_id":"00000000-0000-0000-0000-00000000000c","times":1,"cents":500}]') $$,
  'a member can change an expense of someone else');

-- A settled list is closed until it is reopened.
select set_trip_settled(pg_temp.trip(), true);
select throws_ok('select delete_expense(pg_temp.expense())', 'P0001', null,
  'expenses in a settled list cannot change');
select throws_ok($$ select update_trip(pg_temp.trip(), 'x', '{}', '{}') $$, 'P0001', null, 'nor can its name or people');
select throws_ok('select set_trip_locked(pg_temp.trip(), true)', 'P0001', null, 'nor the lock');
select pg_temp.log_in('d');
select throws_ok('select join_trip(pg_temp.trip())', 'P0001', null, 'nobody can join a settled list');
select pg_temp.log_in('a');
reset role; -- Only an admin can reopen a list, and nobody here is one.
update trips set settled = false;
set local role authenticated;
select lives_ok('select delete_expense(pg_temp.expense())', 'a member can delete after reopening');
select is((select count(*)::int from expense_shares), 0, 'its shares are deleted too');

select * from finish();
rollback;
