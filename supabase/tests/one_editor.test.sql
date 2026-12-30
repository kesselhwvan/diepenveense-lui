-- Checks that only one person at a time can change an expense.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(20);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000a004', 'anna@example.com'),
  ('00000000-0000-0000-0000-00000000b004', 'bram@example.com'),
  ('00000000-0000-0000-0000-00000000c004', 'cas@example.com');
create function pg_temp.person(p_letter text) returns uuid language sql as $$
  select ('00000000-0000-0000-0000-00000000' || p_letter || '004')::uuid;
$$;
create function pg_temp.log_in(p_letter text) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', pg_temp.person(p_letter), 'role', 'authenticated')::text, true);
$$;
create function pg_temp.expense() returns uuid language sql as $$ select current_setting('test.expense')::uuid $$;
create function pg_temp.signals() returns integer language plpgsql security definer as $$
declare
  v_count integer;
begin
  select count(*) into v_count from realtime.messages
  where id > coalesce(nullif(current_setting('test.seen', true), ''), '0')::bigint;
  perform set_config('test.seen', (select coalesce(max(id), 0)::text from realtime.messages), true);
  perform set_config('private.told', '', true);
  return v_count;
end;
$$;
-- Acts as if nothing was heard from the phone for a while.
create function pg_temp.wait() returns void language sql security definer as $$
  update expense_editors set until = now() - interval '1 second';
$$;

set local role authenticated;
select pg_temp.log_in('a');
select set_config('test.trip', create_trip('Reis', array[pg_temp.person('b')])::text, true);
select set_config('test.expense', save_expense(null, current_setting('test.trip')::uuid, pg_temp.person('a'), 100,
  'Bier', '2027-01-01', jsonb_build_array(jsonb_build_object(
    'user_id', pg_temp.person('a'), 'times', 1, 'cents', 100)))::text, true);
select pg_temp.signals();
select is(start_edit(pg_temp.expense()), pg_temp.person('a'), 'the first one gets it');
select is(pg_temp.signals(), 1, 'and the others hear that');
select is(start_edit(pg_temp.expense()), pg_temp.person('a'), 'and can go on');
select is(pg_temp.signals(), 0, 'which the others do not hear');
select is((select until - now() from expense_editors), interval '50 seconds',
  'it lasts longer than the app waits before going on');

select pg_temp.log_in('b');
select is(start_edit(pg_temp.expense()), pg_temp.person('a'), 'someone else hears who is busy');
select is((select user_id from expense_editors), pg_temp.person('a'), 'and can see it');
select stop_edit(pg_temp.expense());
select is(start_edit(pg_temp.expense()), pg_temp.person('a'), 'and cannot end it');
select pg_temp.log_in('c');
select is((select count(*)::int from expense_editors), 0, 'who is not on the list sees nothing');
select throws_ok('select start_edit(pg_temp.expense())', '42501', null, 'and cannot start');
select throws_ok('delete from expense_editors', '42501', null, 'nobody can write directly');

select pg_temp.log_in('a');
select pg_temp.signals();
select stop_edit(pg_temp.expense());
select is(pg_temp.signals(), 1, 'the others hear when it is free');
select pg_temp.log_in('b');
select is(start_edit(pg_temp.expense()), pg_temp.person('b'), 'then someone else gets it');
select pg_temp.wait();
select pg_temp.signals();
select pg_temp.log_in('a');
select is(start_edit(pg_temp.expense()), pg_temp.person('a'), 'also from a phone that is gone');
select is(pg_temp.signals(), 1, 'which the others hear');

select throws_ok('select start_edit(gen_random_uuid())', 'P0002', null, 'the expense must exist');
select set_trip_settled(current_setting('test.trip')::uuid, true);
select throws_ok('select start_edit(pg_temp.expense())', 'P0001', null, 'the list must be open');
reset role;
update trips set settled = false;
set local role authenticated;
select lives_ok('select delete_expense(pg_temp.expense())', 'an expense can be deleted while it is open');

set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select throws_ok('select * from expense_editors', '42501', null, 'a visitor sees nothing');
select throws_ok('select start_edit(gen_random_uuid())', '42501', null, 'and does nothing');

select * from finish();
rollback;
