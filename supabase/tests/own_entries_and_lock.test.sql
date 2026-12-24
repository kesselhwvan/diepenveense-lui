-- Checks that friends can only change their own entries, that admins can change
-- everything, and that nobody gets on a locked list.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(38);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a2', 'anna@example.com'),
  ('00000000-0000-0000-0000-0000000000b2', 'bram@example.com'),
  ('00000000-0000-0000-0000-0000000000c2', 'cas@example.com'),
  ('00000000-0000-0000-0000-0000000000d2', 'daan@example.com');
update profiles set is_admin = true where id = '00000000-0000-0000-0000-0000000000d2';

create function pg_temp.person(p_letter text) returns uuid language sql as $$
  select ('00000000-0000-0000-0000-0000000000' || p_letter || '2')::uuid;
$$;
create function pg_temp.log_in(p_letter text) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', pg_temp.person(p_letter), 'role', 'authenticated')::text, true);
$$;
create function pg_temp.trip() returns uuid language sql as $$
  select current_setting('test.trip')::uuid;
$$;
create function pg_temp.expense() returns uuid language sql as $$
  select current_setting('test.expense')::uuid;
$$;
create function pg_temp.poll() returns uuid language sql as $$
  select current_setting('test.poll')::uuid;
$$;
-- Adds an expense, or changes one, paid by Bram for Anna.
create function pg_temp.save(p_expense uuid, p_cents integer) returns uuid language sql as $$
  select save_expense(p_expense, pg_temp.trip(), pg_temp.person('b'), p_cents, '', '2026-01-01',
    jsonb_build_array(jsonb_build_object('user_id', pg_temp.person('a'), 'times', 1, 'cents', p_cents)));
$$;

-- Anna enters an expense that Bram paid. Cas and Daan (admin) are not on the list.
set local role authenticated;
select pg_temp.log_in('a');
select set_config('test.trip', create_trip('Vakantie', array[pg_temp.person('b')])::text, true);
select set_config('test.expense', pg_temp.save(null, 100)::text, true);
select is((select created_by from expenses), pg_temp.person('a'), 'the app records who entered it');
select ok((select can_edit(e) from expenses e), 'you can edit your own expense');
select lives_ok('select pg_temp.save(pg_temp.expense(), 200)', 'you can change your own expense');

select pg_temp.log_in('b');
select ok((select can_edit(e) from expenses e), 'another member can edit it too');
select lives_ok('select pg_temp.save(pg_temp.expense(), 300)', 'another member can change it');
select pg_temp.log_in('a');
select set_config('test.other', pg_temp.save(null, 70)::text, true);
select pg_temp.log_in('b');
select lives_ok($$ select delete_expense(current_setting('test.other')::uuid) $$,
  'another member can delete an expense');
select pg_temp.log_in('c');
select throws_ok('select pg_temp.save(pg_temp.expense(), 300)', '42501', null,
  'someone who is not on the list cannot change it');
select throws_ok('select delete_expense(pg_temp.expense())', '42501', null,
  'someone who is not on the list cannot delete it');
select pg_temp.log_in('b');

-- Locking.
select lives_ok('select set_trip_locked(pg_temp.trip(), true)', 'any member can lock the list');
select lives_ok('select pg_temp.save(null, 50)', 'members can still add expenses');
select throws_ok($$ select update_trip(pg_temp.trip(), 'Vakantie', array[pg_temp.person('c')], '{}') $$,
  'P0001', null, 'nobody can be added to a locked list');
select throws_ok($$ select update_trip(pg_temp.trip(), 'Zomer', '{}', '{}') $$, 'P0001', null,
  'a locked list cannot be renamed');
select pg_temp.log_in('c');
select throws_ok('select join_trip(pg_temp.trip())', 'P0001', null, 'nobody can join a locked list');
select throws_ok('select set_trip_locked(pg_temp.trip(), false)', '42501', null,
  'someone else cannot unlock it');
select is((select count(*)::int from expenses), 0, 'someone else cannot see its expenses');
select pg_temp.log_in('a');
select lives_ok('select set_trip_locked(pg_temp.trip(), false)', 'another member can unlock it');
select pg_temp.log_in('c');
select lives_ok('select join_trip(pg_temp.trip())', 'then a friend can join');
select lives_ok('select set_trip_settled(pg_temp.trip(), true)', 'every member can settle');
select throws_ok('select set_trip_settled(pg_temp.trip(), false)', '42501', null,
  'a member cannot reopen');

-- The admin, who is not on the list.
select pg_temp.log_in('d');
select lives_ok('select set_trip_settled(pg_temp.trip(), false)', 'an admin can reopen any list');
select is((select count(*)::int from expenses), 2, 'an admin sees all expenses');
select is((select count(*)::int from expense_shares), 2, 'an admin sees all shares');
select lives_ok('select pg_temp.save(pg_temp.expense(), 400)', 'an admin can change any expense');
select is((select created_by from expenses where id = pg_temp.expense()), pg_temp.person('a'),
  'it stays the expense of the person who entered it');
select lives_ok('select delete_expense(pg_temp.expense())', 'an admin can delete any expense');
select lives_ok('select set_trip_locked(pg_temp.trip(), true)', 'an admin can lock any list');

-- Date polls.
select pg_temp.log_in('a');
select set_config('test.poll', create_poll('Borrel', '{2027-01-01,2027-01-02}')::text, true);
select answer_poll(pg_temp.poll(), '2027-01-01', true);
select pg_temp.log_in('b');
select throws_ok($$ select answer_poll_for(pg_temp.poll(), '2027-01-01', pg_temp.person('a'), false) $$,
  '42501', null, 'nobody can answer for someone else');
select throws_ok($$ select update_poll(pg_temp.poll(), 'x', '{}', '{}') $$, '42501', null, 'nor rename a poll');
select throws_ok($$ select delete_poll_date(pg_temp.poll(), '2027-01-01') $$, '42501', null,
  'nor delete a date');
select throws_ok('select set_poll_deleted(pg_temp.poll(), true)', '42501', null, 'nor delete a poll');
select pg_temp.log_in('d');
select lives_ok($$ select answer_poll_for(pg_temp.poll(), '2027-01-01', pg_temp.person('a'), false) $$,
  'an admin can correct an answer');
select ok(not (select available from poll_answers), 'the answer is corrected');
select lives_ok($$ select update_poll(pg_temp.poll(), 'Feest', '{}', '{}') $$, 'an admin can rename a poll');
select lives_ok($$ select delete_poll_date(pg_temp.poll(), '2027-01-01') $$, 'an admin can delete a date');
select throws_ok($$ select delete_poll_date(pg_temp.poll(), '2027-01-02') $$, 'P0001', null,
  'the last date stays');
select lives_ok('select set_poll_deleted(pg_temp.poll(), true)', 'an admin can delete a poll');

set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select throws_ok('select set_trip_locked(pg_temp.trip(), true)', '42501', null, 'a visitor cannot lock');
select throws_ok('select set_poll_deleted(pg_temp.poll(), true)', '42501', null, 'a visitor cannot delete a poll');

select * from finish();
rollback;
