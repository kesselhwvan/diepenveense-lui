-- Checks moving everyone to one side for a service, after which people can still differ.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(17);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000ae', 'anna@example.com'),
  ('00000000-0000-0000-0000-0000000000be', 'bram@example.com'),
  ('00000000-0000-0000-0000-0000000000ce', 'cas@example.com');
-- Anna is the owner and Bram an admin.
update profiles set is_admin = true, is_owner = true where id = '00000000-0000-0000-0000-0000000000ae';
update profiles set is_admin = true where id = '00000000-0000-0000-0000-0000000000be';
create function pg_temp.log_in(p_letter text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object(
    'sub', '00000000-0000-0000-0000-0000000000' || p_letter || 'e', 'role', 'authenticated')::text, true);
$$;

set local role authenticated;
select pg_temp.log_in('c');
select create_trip('Reis', '{}');
select is((select count(*)::int from services where enabled), 2, 'every service starts on');
select throws_ok($$ select set_service_enabled('expenses', false) $$, '42501', null,
  'a friend cannot turn a service off');
select throws_ok('update services set enabled = false', '42501', null, 'nor write to the table');

select pg_temp.log_in('b');
select lives_ok($$ select set_service_enabled('expenses', false) $$, 'an admin can');
select throws_ok($$ select set_service_enabled('x', false) $$, '22023', null, 'only known services');
select is((select count(*)::int from trips), 0, 'then an admin has no access either');

select pg_temp.log_in('c');
select is((select count(*)::int from trips), 0, 'a friend sees nothing');
select throws_ok($$ select create_trip('x', '{}') $$, '42501', null, 'and cannot change anything');
select lives_ok($$ select create_poll('Borrel', '{2027-01-09}') $$, 'the other service still works');

select pg_temp.log_in('a');
select is((select count(*)::int from trips), 1, 'the owner still has access');
select set_access('00000000-0000-0000-0000-0000000000be', 'expenses', true);
select pg_temp.log_in('b');
select is((select count(*)::int from trips), 1, 'one person can be turned on while everyone is off');
select pg_temp.log_in('c');
select is((select count(*)::int from trips), 0, 'which changes nothing for the others');
select pg_temp.log_in('a');
select set_service_enabled('expenses', true);
select set_access('00000000-0000-0000-0000-0000000000be', 'expenses', false);
select pg_temp.log_in('c');
select is((select count(*)::int from trips), 1, 'everyone back on: a friend sees everything again');
select pg_temp.log_in('b');
select is((select count(*)::int from trips), 0, 'except someone who is turned off after that');
select pg_temp.log_in('a');
select set_service_enabled('expenses', true);
select pg_temp.log_in('b');
select is((select count(*)::int from trips), 1, 'the next time, everyone is on again');

set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select throws_ok('select * from services', '42501', null, 'a visitor sees nothing');
select throws_ok($$ select set_service_enabled('dates', false) $$, '42501', null, 'and changes nothing');

select * from finish();
rollback;
