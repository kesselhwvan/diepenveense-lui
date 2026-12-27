-- Checks turning services on and off for people, and that the owner is safe.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(35);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000ac', 'anna@example.com'),
  ('00000000-0000-0000-0000-0000000000bc', 'bram@example.com'),
  ('00000000-0000-0000-0000-0000000000cc', 'cas@example.com');
-- Anna is the owner and Bram an admin.
update profiles set is_admin = true, is_owner = true where id = '00000000-0000-0000-0000-0000000000ac';
update profiles set is_admin = true where id = '00000000-0000-0000-0000-0000000000bc';

create function pg_temp.person(p_letter text) returns uuid language sql as $$
  select ('00000000-0000-0000-0000-0000000000' || p_letter || 'c')::uuid;
$$;
create function pg_temp.log_in(p_letter text) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', pg_temp.person(p_letter), 'role', 'authenticated')::text, true);
$$;

select throws_ok($$ update profiles set is_admin = false where is_owner $$, '23514', null,
  'the owner stays an admin, also in the dashboard');
select throws_ok($$ update profiles set is_admin = true, is_owner = true where id = pg_temp.person('b') $$,
  '23505', null, 'there is only one owner');

set local role authenticated;
select pg_temp.log_in('c');
select set_config('test.trip', create_trip('Reis', array[pg_temp.person('a')])::text, true);
select set_config('test.expense', save_expense(null, current_setting('test.trip')::uuid, pg_temp.person('c'), 100, 'Bier', '2027-01-01',
  jsonb_build_array(jsonb_build_object('user_id', pg_temp.person('a'), 'times', 1, 'cents', 100)))::text, true);
select set_config('test.poll', create_poll('Borrel', '{2027-01-09}', array[pg_temp.person('a')])::text, true);
select throws_ok($$ select set_access(pg_temp.person('c'), 'admin', true) $$, '42501', null,
  'a friend cannot become an admin');
select throws_ok($$ select set_access(pg_temp.person('b'), 'dates', false) $$, '42501', null,
  'a friend cannot turn anything off');
select throws_ok($$ update profiles set can_use_dates = true $$, '42501', null,
  'nobody can write to the columns directly');
select throws_ok($$ update profiles set is_owner = true $$, '42501', null, 'nor become the owner');

-- The other admin, who also makes a list and a date poll that Cas is not on.
select pg_temp.log_in('b');
select set_config('test.other_trip', create_trip('Van Bram', array[pg_temp.person('b')])::text, true);
select set_config('test.other_poll', create_poll('Van Bram', '{2027-01-09}', array[pg_temp.person('b')])::text, true);
select throws_ok($$ select set_access(pg_temp.person('a'), 'admin', false) $$, '42501', null,
  'an admin cannot take over from the owner');
select throws_ok($$ select set_access(pg_temp.person('a'), 'expenses', false) $$, '42501', null,
  'an admin cannot shut out the owner');
select throws_ok($$ select set_access(pg_temp.person('c'), 'admin', true) $$, '42501', null,
  'only the owner makes admins');
select lives_ok($$ select set_access(pg_temp.person('c'), 'expenses', false) $$,
  'an admin can turn a service off');

-- Cas, without the lists.
select pg_temp.log_in('c');
select is((select count(*)::int from trips), 0, 'sees no lists');
select is((select count(*)::int from trip_members), 0, 'sees nobody on lists');
select is((select count(*)::int from expenses), 0, 'sees no expenses');
select is((select count(*)::int from expense_shares), 0, 'sees no shares');
select is((select count(*)::int from trip_log), 0, 'sees no record');
select throws_ok($$ select create_trip('x', '{}') $$, '42501', null, 'cannot make a list');
select throws_ok($$ select set_trip_locked(current_setting('test.trip')::uuid, true) $$, '42501', null,
  'cannot change a list');
select throws_ok($$ select join_trip(current_setting('test.other_trip')::uuid) $$, '42501', null,
  'cannot join a list');
select throws_ok($$ select save_expense(null, current_setting('test.trip')::uuid, pg_temp.person('c'), 100, 'x',
  '2027-01-01', jsonb_build_array(jsonb_build_object('user_id', pg_temp.person('c'), 'times', 1, 'cents', 100))) $$,
  '42501', null, 'cannot add an expense, also while still on the list');
select throws_ok($$ select delete_expense(current_setting('test.expense')::uuid) $$, '42501', null,
  'nor delete one');
select is((select count(*)::int from polls), 2, 'still sees date polls');
select lives_ok($$ select answer_poll(current_setting('test.poll')::uuid, '2027-01-09', true) $$,
  'can still answer them');

-- The owner turns it around.
select pg_temp.log_in('a');
select set_access(pg_temp.person('c'), 'expenses', true);
select set_access(pg_temp.person('c'), 'dates', false);
select lives_ok($$ select set_access(pg_temp.person('c'), 'admin', true) $$, 'the owner can make an admin');
select throws_ok($$ select set_access(pg_temp.person('a'), 'admin', false) $$, '42501', null,
  'the owner cannot stop being an admin');
select throws_ok($$ select set_access(pg_temp.person('c'), 'x', false) $$, '22023', null, 'only known rights');
select set_access(pg_temp.person('c'), 'admin', false);
select pg_temp.log_in('c');
select is((select count(*)::int from expenses), 1, 'the lists are back');
select is((select count(*)::int from polls) + (select count(*)::int from poll_dates)
  + (select count(*)::int from poll_answers) + (select count(*)::int from poll_members), 0,
  'date polls are gone');
select throws_ok($$ select create_poll('x', '{2027-01-09}') $$, '42501', null, 'cannot make a date poll');
select throws_ok($$ select answer_poll(current_setting('test.poll')::uuid, '2027-01-09', false) $$, '42501', null,
  'cannot answer');
select throws_ok($$ select join_poll(current_setting('test.other_poll')::uuid) $$, '42501', null,
  'cannot join one');
select throws_ok($$ select add_poll_dates(current_setting('test.poll')::uuid, '{2027-01-10}') $$, '42501', null,
  'cannot add dates');
select throws_ok($$ select set_poll_locked(current_setting('test.poll')::uuid, true) $$, '42501', null,
  'cannot lock one');
select pg_temp.log_in('a');
select set_access(pg_temp.person('c'), 'admin', true);
select pg_temp.log_in('c');
select is((select count(*)::int from polls), 0, 'an admin without the service sees none either');
select pg_temp.log_in('a');
select lives_ok($$ select set_access(pg_temp.person('c'), 'admin', false) $$, 'the owner can unmake an admin');

set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select throws_ok($$ select set_access(null, 'dates', false) $$, '42501', null, 'a visitor can do nothing');

select * from finish();
rollback;
