-- Checks that only an admin can make a list without being on it.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(8);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a5', 'anna@example.com'),
  ('00000000-0000-0000-0000-0000000000d5', 'daan@example.com');
update profiles set is_admin = true where id = '00000000-0000-0000-0000-0000000000d5';

create function pg_temp.person(p_letter text) returns uuid language sql as $$
  select ('00000000-0000-0000-0000-0000000000' || p_letter || '5')::uuid;
$$;
create function pg_temp.log_in(p_letter text) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', pg_temp.person(p_letter), 'role', 'authenticated')::text, true);
$$;
create function pg_temp.members(p_name text) returns uuid[] language sql as $$
  select array_agg(m.user_id order by m.user_id)
  from trips t join trip_members m on m.trip_id = t.id where t.name = p_name;
$$;

set local role authenticated;
select pg_temp.log_in('d');
select lives_ok($$ select create_trip('Zonder Daan', array[pg_temp.person('a')]) $$,
  'an admin can make a list for others');
select is(pg_temp.members('Zonder Daan'), array[pg_temp.person('a')], 'the admin is not on it');
select create_trip('Met Daan', array[pg_temp.person('a'), pg_temp.person('d')]);
select is(pg_temp.members('Met Daan'), array[pg_temp.person('a'), pg_temp.person('d')],
  'an admin can also be on it');
select throws_ok($$ select create_trip('Leeg', '{}') $$, 'P0001', null, 'a list cannot be empty');
select throws_ok($$ select create_trip('Leeg', null) $$, 'P0001', null, 'a list needs people');

select pg_temp.log_in('a');
select create_trip('Van Anna', array[pg_temp.person('d')]);
select is(pg_temp.members('Van Anna'), array[pg_temp.person('a'), pg_temp.person('d')],
  'someone else is always on their own list');
select lives_ok(
  $$ select set_trip_locked((select id from trips where name = 'Zonder Daan'), true) $$,
  'the people on the list can manage it');

set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select throws_ok($$ select create_trip('x', '{}') $$, '42501', null, 'a visitor cannot make a list');

select * from finish();
rollback;
