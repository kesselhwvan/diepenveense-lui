-- Checks the signal after a change, and that nobody overwrites the change of someone else.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(32);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000a001', 'anna@example.com'),
  ('00000000-0000-0000-0000-00000000b001', 'bram@example.com');
create function pg_temp.log_in(p_letter text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object(
    'sub', '00000000-0000-0000-0000-00000000' || p_letter || '001', 'role', 'authenticated')::text, true);
$$;
create function pg_temp.save(p_id uuid, p_cents integer, p_version integer) returns uuid language sql as $$
  select save_expense(p_id, current_setting('test.trip')::uuid, '00000000-0000-0000-0000-00000000a001',
    p_cents, 'Bier', '2026-01-01', jsonb_build_array(jsonb_build_object(
      'user_id', '00000000-0000-0000-0000-00000000a001', 'times', 1, 'cents', p_cents)),
    false, p_version);
$$;
-- How many signals there were since the last call. Then acts as if a new change starts.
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

select pg_temp.signals();
set local role authenticated;
select pg_temp.log_in('a');
select set_config('test.trip',
  create_trip('Reis', '{00000000-0000-0000-0000-00000000b001}')::text, true);
select is(pg_temp.signals(), 1, 'one signal for a new list');
select set_config('test.expense', pg_temp.save(null, 100, null)::text, true);
select is(pg_temp.signals(), 1, 'one for an expense with its shares');
select is((select version from expenses), 1, 'a new expense has version 1');

select pg_temp.save(current_setting('test.expense')::uuid, 200, 1);
select is(pg_temp.signals(), 1, 'one for a change');
select is((select version from expenses), 2, 'which goes up a version');

select pg_temp.log_in('b');
select throws_ok($$ select pg_temp.save(current_setting('test.expense')::uuid, 300, 1) $$,
  'DL002', null, 'an older version cannot be saved');
select is((select cents from expenses), 200, 'so the change of someone else stays');
select is((select sum(cents)::int from expense_shares), 200, 'with its shares');
select lives_ok($$ select pg_temp.save(current_setting('test.expense')::uuid, 300, 2) $$,
  'the latest version can');
select lives_ok($$ select pg_temp.save(current_setting('test.expense')::uuid, 400, null) $$,
  'an older app without versions still works');
select is((select version from expenses), 4, 'and counts too');

select throws_ok($$ select pg_temp.save('00000000-0000-0000-0000-00000000dead', 100, 1) $$,
  'P0002', null, 'the app can tell that an expense was deleted in the meantime');
select update_trip(current_setting('test.trip')::uuid, 'Reis naar Texel', '{}', '{}');
select update_trip(current_setting('test.trip')::uuid, null, '{}',
  '{00000000-0000-0000-0000-00000000b001}');
select is((select name from trips), 'Reis naar Texel', 'changing only the people keeps the name');

select pg_temp.signals();
select set_config('test.poll', create_poll('Borrel', '{2027-01-09}')::text, true);
select is(pg_temp.signals(), 1, 'one for a new date poll');
select answer_poll(current_setting('test.poll')::uuid, '2027-01-09', true);
select is(pg_temp.signals(), 1, 'one for an answer');
select pick_poll_date(current_setting('test.poll')::uuid, '2027-01-09');
select is(pg_temp.signals(), 1, 'one for picking the date');
select set_poll_locked(current_setting('test.poll')::uuid, true);
select set_poll_locked(current_setting('test.poll')::uuid, false);
select is(pg_temp.signals(), 1, 'one for the lock, twice in the same change');
select pg_temp.log_in('a');
select join_poll(current_setting('test.poll')::uuid);
select is(pg_temp.signals(), 1, 'one for joining a date poll');
select set_trip_locked(current_setting('test.trip')::uuid, true);
select is(pg_temp.signals(), 1, 'one for locking a list');
select set_trip_locked(current_setting('test.trip')::uuid, false);
select pg_temp.signals();
select pg_temp.log_in('b');
select join_trip(current_setting('test.trip')::uuid);
select is(pg_temp.signals(), 1, 'one for joining a list');
reset role;
update profiles set is_admin = true where display_name = 'anna';
set local role authenticated;
select pg_temp.signals();
select pg_temp.log_in('a');
select set_access('00000000-0000-0000-0000-00000000b001', 'dates', false);
select is(pg_temp.signals(), 1, 'one for access');
select set_service_enabled('dates', true);
select is(pg_temp.signals(), 1, 'one for the switch for everyone');
select set_push_kind('ready', true);
select is(pg_temp.signals(), 0, 'none for what one person chooses');
select pg_temp.log_in('b');
select update_poll(current_setting('test.poll')::uuid, null, '{}', '{}');
select is((select name from polls), 'Borrel', 'a date poll keeps its name too');

select set_config('realtime.topic', 'changes', true);
select ok((select count(*) > 0 from realtime.messages), 'someone who is logged in can listen');
select is((select count(*)::int from realtime.messages 
  where payload - 'by' <> '{}' or payload ->> 'by' is not null), 0, 'and hears no details');
select set_config('request.headers', json_build_object('x-app', repeat('x', 100))::text, true);
select pg_temp.signals();
select set_trip_locked(current_setting('test.trip')::uuid, true);
select is((select payload from realtime.messages order by id desc limit 1),
  jsonb_build_object('by', repeat('x', 36)), 'except which open app did it, at most 36 letters');
select set_trip_locked(current_setting('test.trip')::uuid, false);
select throws_ok($$ insert into realtime.messages (topic, extension) values ('changes', 'broadcast') $$,
  '42501', null, 'but cannot send');
select set_config('realtime.topic', 'x', true);
select is((select count(*)::int from realtime.messages), 0, 'nor listen to anything else');

-- Every table that the app reads tells it when something changes.
reset role;
select is((select string_agg(relname, ',' order by relname) from pg_class
    where relnamespace = 'public'::regnamespace and relkind = 'r' and not exists (
      select 1 from pg_trigger where tgrelid = pg_class.oid and tgname = 'tell_changed')),
  'expense_shares,notices,push_kinds,push_phones,trip_log', 'only tables that never change alone, or for one person, have no signal');
-- And every table of a service checks the access.
select is((select string_agg(relname, ',' order by relname) from pg_class
    where relnamespace = 'public'::regnamespace and relkind = 'r' and not exists (
      select 1 from pg_trigger where tgrelid = pg_class.oid and tgname = 'check_access')),
  'expense_editors,notices,profiles,push_kinds,push_phones,services,trip_log', 'only tables that nobody writes to directly have no check');

set local role anon;
select set_config('realtime.topic', 'changes', true);
select is((select count(*)::int from realtime.messages), 0, 'a visitor hears nothing');

select * from finish();
rollback;
