-- Checks lists and date polls that are locked from the start.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(8);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000ab', 'anna@example.com'),
  ('00000000-0000-0000-0000-0000000000bb', 'bram@example.com');
create function pg_temp.log_in(p_letter text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object(
    'sub', '00000000-0000-0000-0000-0000000000' || p_letter || 'b', 'role', 'authenticated')::text, true);
$$;

set local role authenticated;
select pg_temp.log_in('a');
select set_config('test.trip', create_trip('Dicht', '{}', true)::text, true);
select set_config('test.poll', create_poll('Dicht', '{2027-01-09}', '{}', true)::text, true);
select ok((select locked from trips), 'a list can start locked');
select ok((select locked from polls), 'a date poll can start locked');
select is((select string_agg(kind, ',' order by id) from trip_log), 'created,locked,members',
  'the record says so');
select is((select count(*)::int from poll_dates), 1, 'the dates are saved');

select pg_temp.log_in('b');
select throws_ok($$ select join_trip(current_setting('test.trip')::uuid) $$, 'P0001', null,
  'nobody can join the list');
select throws_ok($$ select join_poll(current_setting('test.poll')::uuid) $$, 'P0001', null,
  'nobody can join the date poll');
select create_trip('Open', '{}');
select ok(not (select locked from trips where name = 'Open'), 'without asking, a list starts open');

set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select throws_ok($$ select create_trip('x', '{}', true) $$, '42501', null, 'a visitor cannot make a list');

select * from finish();
rollback;
