-- Checks the rules of the date picker as a visitor and as two friends.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(16);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'anna@example.com'),
  ('00000000-0000-0000-0000-00000000000b', 'bram@example.com');
create function pg_temp.log_in(p_letter text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object(
    'sub', '00000000-0000-0000-0000-00000000000' || p_letter, 'role', 'authenticated')::text, true);
$$;
create function pg_temp.poll() returns uuid language sql as $$
  select current_setting('test.poll')::uuid;
$$;

set local role authenticated;
select pg_temp.log_in('a');
select set_config('test.poll', create_poll(' Etentje ', '{2027-01-09,2027-01-10}')::text, true);
select is((select name from polls), 'Etentje', 'a friend can make a poll');
select is((select count(*)::int from poll_dates), 2, 'the dates are saved');
select throws_ok($$ select create_poll('Leeg', '{}') $$, '23514', null, 'a poll needs a date');
select lives_ok($$ select answer_poll(pg_temp.poll(), '2027-01-09', true) $$, 'a friend can answer');

select pg_temp.log_in('b');
select is((select count(*)::int from polls), 1, 'every friend can see the poll');
select join_poll(pg_temp.poll());
select lives_ok($$ select add_poll_dates(pg_temp.poll(), '{2027-01-09,2027-01-16}') $$,
  'everyone on it can add dates');
select is((select count(*)::int from poll_dates), 3, 'an existing date is not added twice');
select is((select count(*)::int from poll_answers), 1, 'its answers are kept');
select answer_poll(pg_temp.poll(), '2027-01-09', true);
select answer_poll(pg_temp.poll(), '2027-01-09', false);
select is((select array_agg(available order by user_id) from poll_answers), '{t,f}',
  'an answer can change, and only your own');
select throws_ok($$ select answer_poll(pg_temp.poll(), '2027-02-01', true) $$, '23503', null,
  'only dates in the poll can be answered');
select throws_ok($$ update poll_answers set available = false $$, '42501', null,
  'nobody can write to the tables directly');

set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select throws_ok('select * from polls', '42501', null, 'a visitor cannot read polls');
select throws_ok('select * from poll_answers', '42501', null, 'a visitor cannot read answers');
select throws_ok($$ select create_poll('x', '{2027-01-09}') $$, '42501', null,
  'a visitor cannot make a poll');
select throws_ok($$ select add_poll_dates(pg_temp.poll(), '{2027-01-11}') $$, '42501', null,
  'a visitor cannot add dates');
select throws_ok($$ select answer_poll(pg_temp.poll(), '2027-01-09', true) $$, '42501', null,
  'a visitor cannot answer');

select * from finish();
rollback;
