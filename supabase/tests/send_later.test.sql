-- Checks that an expense that the app sends again is added only once.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(15);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000a005', 'anna@example.com'),
  ('00000000-0000-0000-0000-00000000b005', 'bram@example.com');
create function pg_temp.person(p_letter text) returns uuid language sql as $$
  select ('00000000-0000-0000-0000-00000000' || p_letter || '005')::uuid;
$$;
create function pg_temp.log_in(p_letter text) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', pg_temp.person(p_letter), 'role', 'authenticated')::text, true);
$$;
create function pg_temp.trip() returns uuid language sql as $$ select current_setting('test.trip')::uuid $$;
-- Sends an expense with the id that the app gave it.
create function pg_temp.send(p_digit integer, p_cents integer, p_version integer default 0, p_trip uuid default pg_temp.trip())
returns uuid language sql as $$
  select save_expense(('00000000-0000-4000-8000-00000000000' || p_digit)::uuid, p_trip, pg_temp.person('a'),
    p_cents, 'Bier', '2027-01-01', jsonb_build_array(
      jsonb_build_object('user_id', pg_temp.person('a'), 'times', 1, 'cents', p_cents - 1),
      jsonb_build_object('user_id', pg_temp.person('b'), 'times', 1, 'cents', 1)), false, p_version);
$$;

reset role;
insert into push_kinds (user_id, kind) values (pg_temp.person('b'), 'expense');
set local role authenticated;
select pg_temp.log_in('a');
select set_config('test.trip', create_trip('Reis', array[pg_temp.person('b')])::text, true);

select is(pg_temp.send(1, 500), '00000000-0000-4000-8000-000000000001', 'the app chooses the id');
select is((select version || ' ' || cents || ' ' || (created_by = pg_temp.person('a')) from expenses), '1 500 true',
  'it is a normal new expense');
select is(pg_temp.send(1, 500), '00000000-0000-4000-8000-000000000001', 'sending it again is fine');
select is((select count(*) || ' ' || sum(version) from expenses), '1 1', 'and changes nothing');
select is((select count(*)::int from expense_shares), 2, 'nor the shares');
select pg_temp.log_in('b');
select is((select count(*)::int from notices where kind = 'expense'), 1, 'the others hear it once');

select pg_temp.log_in('a');
select pg_temp.send(1, 700, 1);
select is((select version || ' ' || cents from expenses), '2 700', 'it can be changed afterwards');
select pg_temp.send(1, 500);
select is((select version || ' ' || cents from expenses), '2 700', 'and an old copy does not undo that');

select pg_temp.log_in('b');
select throws_ok('select pg_temp.send(1, 900)', '23505', null, 'someone else cannot send it again');
select pg_temp.log_in('a');
select delete_expense('00000000-0000-4000-8000-000000000001');
select pg_temp.send(1, 500);
select is((select count(*)::int from expenses), 0, 'nor does it bring back a deleted one');

select pg_temp.send(2, 500);
select set_config('test.other', create_trip('Andere', '{}')::text, true);
select throws_ok($$ select save_expense('00000000-0000-4000-8000-000000000002', current_setting('test.other')::uuid,
  pg_temp.person('a'), 100, 'Bier', '2027-01-01', jsonb_build_array(
  jsonb_build_object('user_id', pg_temp.person('a'), 'times', 1, 'cents', 100)), false, 0) $$,
  '23505', null, 'an id of another list cannot be used');
select is((select trip_id from expenses), pg_temp.trip(), 'so that expense stays where it is');

select set_trip_settled(pg_temp.trip(), true);
select throws_ok($$ select pg_temp.send(3, 500) $$, 'P0001', null, 'nothing is added to a settled list');
select is(pg_temp.send(2, 500), '00000000-0000-4000-8000-000000000002', 'but one that was already added counts as added');
select pg_temp.log_in('b');
select throws_ok($$ select pg_temp.send(2, 500) $$, 'P0001', null, 'only for who added it');

select * from finish();
rollback;
