-- Checks signing off on a list, and who gets which notice.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(48);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000a002', 'anna@example.com'),
  ('00000000-0000-0000-0000-00000000b002', 'bram@example.com'),
  ('00000000-0000-0000-0000-00000000c002', 'cas@example.com'),
  ('00000000-0000-0000-0000-00000000d002', 'daan@example.com');
update profiles set is_admin = true where id = '00000000-0000-0000-0000-00000000d002';
create function pg_temp.person(p_letter text) returns uuid language sql as $$
  select ('00000000-0000-0000-0000-00000000' || p_letter || '002')::uuid;
$$;
create function pg_temp.log_in(p_letter text) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', pg_temp.person(p_letter), 'role', 'authenticated')::text, true);
$$;
create function pg_temp.trip() returns uuid language sql as $$ select current_setting('test.trip')::uuid $$;
create function pg_temp.poll() returns uuid language sql as $$ select current_setting('test.poll')::uuid $$;
-- The notices of the current person, oldest first.
create function pg_temp.notices() returns text language sql as $$
  select coalesce(string_agg(kind || coalesce(' ' || cents, '') || case when seen then ' seen' else '' end,
    ', ' order by id), '-') from notices;
$$;

-- Being added.
set local role authenticated;
select pg_temp.log_in('a');
select set_config('test.trip', create_trip('Reis', array[pg_temp.person('b')])::text, true);
select set_config('test.poll', create_poll('Borrel', '{2027-01-09}', array[pg_temp.person('b')])::text, true);
select is(pg_temp.notices(), '-', 'who makes something gets no notice');
select pg_temp.log_in('b');
select is(pg_temp.notices(), 'added, added', 'who is added gets one for each');
select is((select actor_id from notices where trip_id = pg_temp.trip()), pg_temp.person('a'), 'with who did it');
select pg_temp.log_in('c');
select is(pg_temp.notices(), '-', 'nobody sees those of someone else');
select join_trip(pg_temp.trip());
select is(pg_temp.notices(), '-', 'joining gives no notice');
select pg_temp.log_in('d');
select is(pg_temp.notices(), '-', 'an admin does not see them either');

-- Reading.
select pg_temp.log_in('b');
select see_notices((select min(id) from notices));
select is(pg_temp.notices(), 'added seen, added', 'reading counts up to the last one on the screen');
select pg_temp.log_in('a');
select see_notices(9999999);
select pg_temp.log_in('b');
select is(pg_temp.notices(), 'added seen, added', 'and only for yourself');
select throws_ok('update notices set seen = false', '42501', null, 'nobody can change them directly');
select throws_ok($$ insert into notices (user_id, trip_id, kind) values (pg_temp.person('a'), pg_temp.trip(), 'ready') $$,
  '42501', null, 'nor write them');

-- Signing off.
select save_expense(null, pg_temp.trip(), pg_temp.person('a'), 900, 'Bier', '2027-01-01', jsonb_build_array(
  jsonb_build_object('user_id', pg_temp.person('a'), 'times', 1, 'cents', 300),
  jsonb_build_object('user_id', pg_temp.person('b'), 'times', 1, 'cents', 300),
  jsonb_build_object('user_id', pg_temp.person('c'), 'times', 1, 'cents', 300)));
select set_ready(pg_temp.trip(), true);
select is((select string_agg(user_id::text, ',') from trip_members where ready), pg_temp.person('b')::text,
  'someone signs off only for themselves');
select throws_ok('update trip_members set ready = true', '42501', null, 'and not directly');
select pg_temp.log_in('a');
select set_ready(pg_temp.trip(), true);
select is(pg_temp.notices(), '-', 'no notice while someone is not ready');
select pg_temp.log_in('d');
select throws_ok('select set_ready(pg_temp.trip(), true)', '42501', null, 'an admin who is not on it cannot sign off');
select pg_temp.log_in('c');
select set_ready(pg_temp.trip(), true);
select is(pg_temp.notices(), '-', 'the last one gets no notice');
select pg_temp.log_in('a');
select is(pg_temp.notices(), 'ready', 'the others hear that everyone is ready');
select pg_temp.log_in('c');
select set_ready(pg_temp.trip(), false);
select pg_temp.log_in('a');
select is(pg_temp.notices(), '-', 'which goes when it is no longer true');
select pg_temp.log_in('c');
select set_ready(pg_temp.trip(), true);
select set_ready(pg_temp.trip(), true);
select pg_temp.log_in('a');
select is(pg_temp.notices(), 'ready', 'and never comes twice');
select update_trip(pg_temp.trip(), null, array[pg_temp.person('d')], '{}');
select is(pg_temp.notices(), '-', 'someone new is not ready yet');
select update_trip(pg_temp.trip(), null, '{}', array[pg_temp.person('d')]);
select pg_temp.log_in('b');
select is(pg_temp.notices(), 'added seen, added, ready', 'without that person, everyone is ready again');
select pg_temp.log_in('d');
select is(pg_temp.notices(), '-', 'who is removed loses the notice');

-- Who adds an expense later is not ready anymore.
select pg_temp.log_in('b');
select save_expense(null, pg_temp.trip(), pg_temp.person('b'), 100, 'Taxi', '2027-01-01', jsonb_build_array(
  jsonb_build_object('user_id', pg_temp.person('b'), 'times', 1, 'cents', 100)));
select is((select count(*)::int from trip_members where ready), 2, 'a later expense keeps the others ready');
select set_ready(pg_temp.trip(), true);

-- Settling.
select set_trip_settled(pg_temp.trip(), true);
select is(pg_temp.notices(), 'added seen, added', 'who settles gets no notice');
select throws_ok('select set_ready(pg_temp.trip(), false)', 'P0001', null, 'a settled list has no signing off');
select pg_temp.log_in('a');
select is(pg_temp.notices(), 'settled 600', 'someone hears what they get back');
select pg_temp.log_in('c');
select is(pg_temp.notices(), 'settled -300', 'or owe');
select set_config('test.other', create_trip('Andere', '{}')::text, true);
select set_ready(current_setting('test.other')::uuid, true);
select pg_temp.log_in('d');
select set_trip_settled(pg_temp.trip(), false);
select is((select count(*)::int from trip_members where ready and trip_id = pg_temp.trip()), 0,
  'after reopening, everyone signs off again');
select is((select count(*)::int from trip_members where ready), 1, 'but not on other lists');
select pg_temp.log_in('c');
select is(pg_temp.notices(), '-', 'and the notice about settling is gone');

-- No access to a service, and the trash.
select pg_temp.log_in('d');
select set_access(pg_temp.person('b'), 'dates', false);
select pg_temp.log_in('b');
select is(pg_temp.notices(), 'added seen', 'no notices of a service that is off');
select pg_temp.log_in('d');
select set_access(pg_temp.person('b'), 'dates', true);
select set_access(pg_temp.person('b'), 'expenses', false);
select pg_temp.log_in('b');
select is(pg_temp.notices(), 'added', 'for lists too');
select throws_ok('select set_ready(pg_temp.trip(), true)', '42501', null, 'nor signing off');
select pg_temp.log_in('d');
select set_access(pg_temp.person('b'), 'expenses', true);
select set_trip_deleted(pg_temp.trip(), true);
select pg_temp.log_in('b');
select is(pg_temp.notices(), 'added', 'nothing about a list in the trash');
select pg_temp.log_in('d');
select set_poll_deleted(pg_temp.poll(), true);
select pg_temp.log_in('b');
select is(pg_temp.notices(), '-', 'nor about a date poll in the trash');

-- Leaving a date poll.
select pg_temp.log_in('a');
select set_config('test.poll', create_poll('Etentje', '{2027-01-09}', array[pg_temp.person('b'), pg_temp.person('c')])::text, true);
select set_config('test.other', create_poll('Bioscoop', '{2027-01-09}', array[pg_temp.person('b')])::text, true);
select update_poll(pg_temp.poll(), null, '{}', array[pg_temp.person('b')]);
select pg_temp.log_in('b');
select is((select string_agg(name, ',') from notices join polls on polls.id = poll_id), 'Bioscoop',
  'who is removed from a date poll loses only that notice');
select pg_temp.log_in('c');
select is((select string_agg(name, ',') from notices join polls on polls.id = poll_id), 'Etentje',
  'and nobody else does');
select pg_temp.log_in('a');
select set_poll_deleted(pg_temp.poll(), true);
select set_poll_deleted(current_setting('test.other')::uuid, true);
select pg_temp.log_in('b');

-- An empty list, and a list of one person.
select set_config('test.trip', create_trip('Leeg', array[pg_temp.person('a')])::text, true);
select set_ready(pg_temp.trip(), true);
select pg_temp.log_in('a');
select set_ready(pg_temp.trip(), true);
select pg_temp.log_in('b');
select is(pg_temp.notices(), '-', 'nothing to settle on an empty list');


-- Then someone, here Bram, adds something after all.
create function pg_temp.add() returns uuid language sql as $$
  select save_expense(null, pg_temp.trip(), pg_temp.person('b'), 200, 'Bier', '2027-01-01', jsonb_build_array(
    jsonb_build_object('user_id', pg_temp.person('a'), 'times', 1, 'cents', 100),
    jsonb_build_object('user_id', pg_temp.person('b'), 'times', 1, 'cents', 100)));
$$;
create function pg_temp.ready() returns text language sql as $$
  select coalesce(string_agg(display_name, ',' order by display_name), '-')
  from trip_members join profiles on id = user_id where trip_id = pg_temp.trip() and ready;
$$;
select set_config('test.expense', pg_temp.add()::text, true);
select is(pg_temp.ready(), 'anna', 'who adds an expense is no longer ready, the others are');
select pg_temp.log_in('a');
select is(pg_temp.notices(), 'added', 'so there is no notice yet');
select pg_temp.log_in('b');
select set_ready(pg_temp.trip(), true);
select pg_temp.log_in('a');
select is(pg_temp.notices(), 'added, ready', 'there is once they sign off again');
select pg_temp.log_in('b');
select save_expense(current_setting('test.expense')::uuid, pg_temp.trip(), pg_temp.person('b'), 300, 'Bier', '2027-01-01',
  jsonb_build_array(jsonb_build_object('user_id', pg_temp.person('b'), 'times', 1, 'cents', 300)), false, 1);
select is(pg_temp.ready(), 'anna,bram', 'changing one leaves everyone ready');
select pg_temp.add();
select pg_temp.log_in('a');
select is(pg_temp.notices(), 'added', 'another expense takes the notice back');
select pg_temp.log_in('b');

-- Old notices go when someone reads.
reset role;
insert into notices (user_id, trip_id, kind, at, seen) values
  (pg_temp.person('b'), pg_temp.trip(), 'added', now() - interval '61 days', true),
  (pg_temp.person('b'), pg_temp.trip(), 'added', now() - interval '61 days', false),
  (pg_temp.person('b'), pg_temp.trip(), 'added', now() - interval '59 days', true);
set local role authenticated;
select see_notices(0);
select is(pg_temp.notices(), 'added, added seen', 'only what is old and read is cleared');

-- Emptying the trash with everything in it.
select pg_temp.log_in('d');
select set_trip_deleted(pg_temp.trip(), true);
select lives_ok('select erase_trips(array[pg_temp.trip()])', 'emptying the trash still works');

set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select throws_ok('select * from notices', '42501', null, 'a visitor sees nothing');
select throws_ok('select see_notices(1)', '42501', null, 'cannot read');
select throws_ok('select set_ready(pg_temp.trip(), true)', '42501', null, 'and cannot sign off');
reset role;
select is((select count(*)::int from notices where trip_id = pg_temp.trip()), 0, 'nothing is left behind');

select * from finish();
rollback;
