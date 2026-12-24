-- Checks that people can take themselves off a list, unless they are in an expense.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(13);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a6', 'anna@example.com'),
  ('00000000-0000-0000-0000-0000000000b6', 'bram@example.com'),
  ('00000000-0000-0000-0000-0000000000d6', 'daan@example.com');
update profiles set is_admin = true where id = '00000000-0000-0000-0000-0000000000d6';

create function pg_temp.person(p_letter text) returns uuid language sql as $$
  select ('00000000-0000-0000-0000-0000000000' || p_letter || '6')::uuid;
$$;
create function pg_temp.log_in(p_letter text) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', pg_temp.person(p_letter), 'role', 'authenticated')::text, true);
$$;
create function pg_temp.trip() returns uuid language sql as $$
  select current_setting('test.trip')::uuid;
$$;
create function pg_temp.remove(p_letters text[]) returns void language sql as $$
  select update_trip(pg_temp.trip(), 'Vakantie', '{}',
    (select array_agg(pg_temp.person(letter)) from unnest(p_letters) as letter));
$$;

set local role authenticated;
select pg_temp.log_in('d');
select set_config('test.trip', create_trip('Vakantie',
  array[pg_temp.person('a'), pg_temp.person('b'), pg_temp.person('d')])::text, true);
select lives_ok($$ select pg_temp.remove('{d}') $$, 'an admin can leave a list');
select throws_ok($$ select pg_temp.remove('{a,b}') $$, 'P0001', null, 'a list cannot become empty');

select pg_temp.log_in('b');
select set_trip_locked(pg_temp.trip(), true);
select throws_ok($$ select pg_temp.remove('{b}') $$, 'P0001', null, 'nobody can leave a locked list');
select throws_ok($$ select pg_temp.remove('{a}') $$, 'P0001', null, 'nor remove someone else');
select lives_ok($$ select update_trip(pg_temp.trip(), 'Vakantie', '{}', '{}') $$,
  'the name of a locked list can change');
select pg_temp.log_in('d');
select throws_ok($$ select pg_temp.remove('{b}') $$, 'P0001', null, 'an admin cannot remove either');
select pg_temp.log_in('b');
select set_trip_locked(pg_temp.trip(), false);
select lives_ok($$ select pg_temp.remove('{b}') $$, 'a member can leave a list');
select throws_ok($$ select pg_temp.remove('{a}') $$, '42501', null,
  'someone who left cannot change the list');

select pg_temp.log_in('a');
select throws_ok($$ select pg_temp.remove('{a}') $$, 'P0001', null, 'the last person cannot leave');
select update_trip(pg_temp.trip(), 'Vakantie', array[pg_temp.person('b')], '{}');
select save_expense(null, pg_temp.trip(), pg_temp.person('a'), 10, '', '2026-01-01',
  '[{"user_id":"00000000-0000-0000-0000-0000000000b6","times":1,"cents":10}]');
select throws_ok($$ select pg_temp.remove('{a}') $$, '23503', null, 'who paid cannot leave');
select pg_temp.log_in('b');
select throws_ok($$ select pg_temp.remove('{b}') $$, '23503', null, 'who shares cannot leave');
select is((select count(*)::int from trip_members where trip_id = pg_temp.trip()), 2,
  'both are still on the list');

set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select throws_ok($$ select update_trip(null, 'x', '{}', '{}') $$, '42501', null,
  'a visitor cannot change a list');

select * from finish();
rollback;
