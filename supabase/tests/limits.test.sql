-- Checks that the database refuses amounts and texts that cannot be right, whatever the app sends.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(16);

insert into auth.users (id, email) values ('00000000-0000-0000-0000-00000000a00c', 'anna@example.com');
create function pg_temp.me() returns uuid language sql as $$ select '00000000-0000-0000-0000-00000000a00c'::uuid $$;
create function pg_temp.save(p_cents integer, p_times integer default 1, p_description text default '') returns uuid
language sql as $$
  select save_expense(null, current_setting('test.trip')::uuid, pg_temp.me(), p_cents, p_description, '2027-01-01',
    jsonb_build_array(jsonb_build_object('user_id', pg_temp.me(), 'times', p_times, 'cents', p_cents)));
$$;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', pg_temp.me(), 'role', 'authenticated')::text, true);

select throws_ok($$ select create_trip('  ', '{}') $$, '23514', null, 'a list needs a name');
select throws_ok($$ select create_trip(repeat('x', 61), '{}') $$, '23514', null, 'that is not too long');
select lives_ok($$ select set_config('test.trip', create_trip(repeat('x', 60), '{}')::text, true) $$, '60 characters is fine');
select throws_ok($$ select create_poll('  ', '{2027-01-09}') $$, '23514', null, 'a date poll needs a name');
select throws_ok($$ select create_poll(repeat('x', 61), '{2027-01-09}') $$, '23514', null, 'that is not too long');

select throws_ok('select pg_temp.save(0)', '23514', null, 'an expense of nothing');
select throws_ok('select pg_temp.save(-100)', '23514', null, 'or less than nothing');
select lives_ok('select pg_temp.save(1000000)', 'ten thousand euros is the most');
select throws_ok('select pg_temp.save(1000001)', '23514', null, 'more is not');
select throws_ok('select pg_temp.save(100, 0)', '23514', null, 'someone who shares counts at least once');
select throws_ok('select pg_temp.save(100, 10001)', '23514', null, 'and not without end');
select throws_ok($$ select save_expense(null, current_setting('test.trip')::uuid, pg_temp.me(), 100, '', '2027-01-01',
  jsonb_build_array(jsonb_build_object('user_id', pg_temp.me(), 'times', 1, 'cents', 200),
    jsonb_build_object('user_id', pg_temp.me(), 'times', 1, 'cents', -100))) $$,
  '23514', null, 'no share is below zero, also if all add up');
select lives_ok($$ select pg_temp.save(100, 1, repeat('x', 200)) $$, 'a description of 200 characters is fine');
select throws_ok($$ select pg_temp.save(100, 1, repeat('x', 201)) $$, '23514', null, 'a longer one is not');

select throws_ok($$ select save_push_phone('https://web.push.apple.com/x', 'short', repeat('a', 22)) $$, '23514', null,
  'the keys of a phone have a fixed size');
select throws_ok($$ select save_push_phone('https://web.push.apple.com/x', repeat('p', 87), 'short') $$, '23514', null,
  'both of them');

select * from finish();
rollback;
