-- Checks who can see and change a date poll, the lock and the trash.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(34);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000aa', 'anna@example.com'),
  ('00000000-0000-0000-0000-0000000000ba', 'bram@example.com'),
  ('00000000-0000-0000-0000-0000000000ca', 'cas@example.com'),
  ('00000000-0000-0000-0000-0000000000da', 'daan@example.com');
update profiles set is_admin = true where id = '00000000-0000-0000-0000-0000000000da';

create function pg_temp.person(p_letter text) returns uuid language sql as $$
  select ('00000000-0000-0000-0000-0000000000' || p_letter || 'a')::uuid;
$$;
create function pg_temp.log_in(p_letter text) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', pg_temp.person(p_letter), 'role', 'authenticated')::text, true);
$$;
create function pg_temp.poll() returns uuid language sql as $$
  select current_setting('test.poll')::uuid;
$$;
create function pg_temp.members() returns text language sql as $$
  select string_agg(display_name, ',' order by display_name)
  from poll_members join profiles on id = user_id where poll_id = pg_temp.poll();
$$;

-- Making and seeing.
set local role authenticated;
select pg_temp.log_in('a');
select set_config('test.poll',
  create_poll('Borrel', '{2027-01-09,2027-01-10}', array[pg_temp.person('b')])::text, true);
select is(pg_temp.members(), 'anna,bram', 'who makes a poll is on it');
select answer_poll(pg_temp.poll(), '2027-01-09', true);
select pg_temp.log_in('b');
select is((select count(*)::int from poll_answers), 1, 'members see the answers');
select pg_temp.log_in('c');
select is((select name from polls where id = pg_temp.poll()), 'Borrel', 'others see that it exists');
select is(pg_temp.members(), 'anna,bram', 'others see who is on it');
select is((select count(*)::int from poll_dates), 0, 'others do not see the dates');
select is((select count(*)::int from poll_answers), 0, 'others do not see the answers');
select throws_ok($$ select answer_poll(pg_temp.poll(), '2027-01-09', true) $$, '42501', null,
  'others cannot answer');
select throws_ok($$ select update_poll(pg_temp.poll(), 'x', '{}', '{}') $$, '42501', null,
  'others cannot change it');
select throws_ok('select set_poll_locked(pg_temp.poll(), true)', '42501', null, 'others cannot lock it');

-- Locking.
select pg_temp.log_in('b');
select lives_ok('select set_poll_locked(pg_temp.poll(), true)', 'any member can lock it');
select throws_ok($$ select update_poll(pg_temp.poll(), 'x', '{}', '{}') $$, 'P0001', null,
  'a locked poll keeps its name and people');
select lives_ok($$ select answer_poll(pg_temp.poll(), '2027-01-09', true) $$,
  'members can still answer');
select pg_temp.log_in('c');
select throws_ok('select join_poll(pg_temp.poll())', 'P0001', null, 'nobody can join a locked poll');
select pg_temp.log_in('d');
select throws_ok($$ select update_poll(pg_temp.poll(), 'x', '{}', '{}') $$, 'P0001', null,
  'also not an admin');
select pg_temp.log_in('a');
select set_poll_locked(pg_temp.poll(), false);

-- Joining and leaving.
select pg_temp.log_in('c');
select lives_ok('select join_poll(pg_temp.poll())', 'a friend can join an open poll');
select is((select count(*)::int from poll_dates), 2, 'and then sees the dates');
select throws_ok($$ select update_poll(pg_temp.poll(), 'Feest', '{}', array[pg_temp.person('b')]) $$,
  '23503', null, 'someone who has answered cannot be removed');
select is((select count(*)::int from poll_answers), 2, 'the answers are still there');
select lives_ok($$ select update_poll(pg_temp.poll(), 'Feest', array[pg_temp.person('d')], '{}') $$,
  'a member can change the name and add someone');
select is((select name from polls where id = pg_temp.poll()), 'Feest', 'the name is new');
select lives_ok($$ select update_poll(pg_temp.poll(), 'Feest', '{}', array[pg_temp.person('d')]) $$,
  'someone without answers can be removed');
select lives_ok($$ select update_poll(pg_temp.poll(), 'Feest', '{}', array[pg_temp.person('c')]) $$,
  'a member without answers can leave');
select pg_temp.log_in('a');
select set_config('test.alone', create_poll('Alleen', '{2027-01-09}')::text, true);
select throws_ok($$ select update_poll(current_setting('test.alone')::uuid, 'x', '{}', array[pg_temp.person('a')]) $$,
  'P0001', null, 'the last person cannot leave');
select throws_ok('select set_poll_deleted(pg_temp.poll(), true)', '42501', null,
  'a member cannot move it to the trash');

-- The admin, who is not on it.
select pg_temp.log_in('d');
select is((select count(*)::int from poll_dates where poll_id = pg_temp.poll()), 2,
  'an admin sees the dates');
select lives_ok($$ select create_poll('Zonder mij', '{2027-01-09}', array[pg_temp.person('a')]) $$,
  'an admin can make a poll for others');
select is((select count(*)::int from poll_members where user_id = pg_temp.person('d')), 0,
  'and is not on it');
select erase_polls(array[pg_temp.poll()]);
select is((select count(*)::int from polls where id = pg_temp.poll()), 1,
  'only polls in the trash can be erased');
select set_poll_deleted(pg_temp.poll(), true);
select hasnt_function('public', 'answer_poll_for', 'nobody can answer for someone else');
select pg_temp.log_in('a');
select throws_ok($$ select answer_poll(pg_temp.poll(), '2027-01-09', false) $$, 'P0001', null,
  'nothing changes in the trash');
select throws_ok('select erase_polls(array[pg_temp.poll()])', '42501', null,
  'a member cannot empty the trash');
select pg_temp.log_in('d');
select erase_polls(array[pg_temp.poll()]);
select is((select count(*)::int from polls where id = pg_temp.poll()), 0, 'an admin can empty the trash');

-- Someone who leaves the group.
select pg_temp.log_in('a');
select set_config('test.poll', create_poll('Weekend', '{2027-01-09}', array[pg_temp.person('b')])::text, true);
select pg_temp.log_in('b');
select answer_poll(pg_temp.poll(), '2027-01-09', true);
-- In the dashboard, where nobody is logged in.
reset role;
select set_config('request.jwt.claims', '{}', true);
select lives_ok($$ delete from auth.users where id = pg_temp.person('b') $$, 'the owner can delete someone who has answered');
select is((select count(*)::int from poll_answers where poll_id = pg_temp.poll()), 0, 'the answers go too');

select * from finish();
rollback;
