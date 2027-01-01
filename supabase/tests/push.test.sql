-- Checks which notices go to which phones, and that nobody can misuse this.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(49);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000a003', 'anna@example.com'),
  ('00000000-0000-0000-0000-00000000b003', 'bram@example.com'),
  ('00000000-0000-0000-0000-00000000c003', 'cas@example.com');
update profiles set is_admin = true where id = '00000000-0000-0000-0000-00000000a003';
create function pg_temp.person(p_letter text) returns uuid language sql as $$
  select ('00000000-0000-0000-0000-00000000' || p_letter || '003')::uuid;
$$;
create function pg_temp.log_in(p_letter text) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', pg_temp.person(p_letter), 'role', 'authenticated')::text, true);
$$;
create function pg_temp.save_phone(p_name text) returns void language sql as $$
  select save_push_phone('https://web.push.apple.com/' || p_name, repeat('p', 87), repeat('a', 22));
$$;
-- Chooses for someone, and is then the admin again.
create function pg_temp.want(p_letter text, p_kind text, p_wanted boolean) returns void language sql as $$
  select pg_temp.log_in(p_letter);
  select set_push_kind(p_kind, p_wanted);
  select pg_temp.log_in('a');
$$;
-- The last job, whatever the role.
create function pg_temp.job() returns uuid language sql security definer as $$
  select id from private.push_jobs where not collected order by at desc, ctid desc limit 1;
$$;
create function pg_temp.jobs() returns integer language sql security definer as $$
  select count(*)::int from private.push_jobs where not collected;
$$;
-- What the Edge Function gets for the last job, as a visitor.
create function pg_temp.collect() returns text language plpgsql as $$
declare
  v_job uuid := pg_temp.job();
  v_text text;
begin
  set local role anon;
  select string_agg(concat_ws(' ', split_part(endpoint, '/', 4), kind, group_name, actor_name, description, cents,
    regexp_replace(path, '[0-9a-f-]{36}', 'ID')), ', ' order by endpoint) into v_text from collect_push(v_job);
  set local role authenticated;
  return coalesce(v_text, '-');
end;
$$;

-- Phones.
set local role authenticated;
select pg_temp.log_in('b');
select lives_ok($$ select pg_temp.save_phone('bram') $$, 'someone can save a phone');
select throws_ok('select * from push_phones', '42501', null, 'nobody can see phones');
select throws_ok($$ select save_push_phone('https://evil.example.com/x', repeat('p', 87), repeat('a', 22)) $$,
  '23514', null, 'only known push services');
select throws_ok($$ select save_push_phone('https://evil.example.com/push.apple.com/', repeat('p', 87), repeat('a', 22)) $$,
  '23514', null, 'also not with the name further on');
select throws_ok($$ select save_push_phone('https://xpush.apple.com/', repeat('p', 87), repeat('a', 22)) $$,
  '23514', null, 'nor with a name that looks like it');
select throws_ok($$ select save_push_phone('http://web.push.apple.com/x', repeat('p', 87), repeat('a', 22)) $$,
  '23514', null, 'nor without encryption');

-- Nothing until someone asks for it.
select is((select count(*)::int from push_kinds), 0, 'at first nothing is on');
select pg_temp.log_in('a');
select create_trip('Stil', array[pg_temp.person('b')]);
select is(pg_temp.collect(), '-', 'so nothing is sent');
select pg_temp.log_in('b');
select is((select count(*)::int from notices), 1, 'but it is in the app');
select set_push_kind(kind, true) from unnest('{added_trip,added_poll,ready,settled,picked}'::text[]) as kind;

-- Being added.
select pg_temp.log_in('a');
select set_config('test.trip', create_trip('Reis', array[pg_temp.person('a'), pg_temp.person('b'), pg_temp.person('c')])::text, true);
select is(pg_temp.jobs(), 1, 'a notice starts one job');
select is(pg_temp.collect(), 'bram added Reis anna /expenses/ID', 'for who has a phone');
select is(pg_temp.jobs(), 0, 'which can be collected only once');
select set_config('test.poll', create_poll('Borrel', '{2027-01-09}', array[pg_temp.person('a'), pg_temp.person('b')])::text, true);
select is(pg_temp.collect(), 'bram added Borrel anna /dates/ID', 'date polls too');
reset role;
select is((select count(*)::int from net.sent where headers ->> 'x-region' = 'eu-central-1'
  and body - 'job' = '{}' and url like 'https://rtzlznezfsqdtoqqriko.supabase.co/%'), 3,
  'the request has only the number, and goes to Frankfurt');
set local role authenticated;

-- What someone chooses.
select pg_temp.log_in('c');
select is((select count(*)::int from push_kinds), 0, 'nobody sees what someone else chose');
select set_push_kind('added_poll', false);
select pg_temp.log_in('a');
select create_poll('Nog een', '{2027-01-09}', array[pg_temp.person('b')]);
select is(pg_temp.collect(), 'bram added Nog een anna /dates/ID', 'nor turns it off for them');
select pg_temp.log_in('b');
select throws_ok($$ insert into push_kinds values (pg_temp.person('b'), 'expense') $$, '42501', null, 'nobody writes to the table');
select throws_ok($$ select set_push_kind('x', true) $$, '23514', null, 'only known kinds');
select lives_ok($$ select set_push_kind('ready', true) $$, 'turning it on twice is fine');
select set_push_kind('added_poll', false);
select is((select string_agg(kind, ',' order by kind) from push_kinds), 'added_trip,picked,ready,settled', 'only that one is off');
select pg_temp.log_in('a');
select create_poll('Stil', '{2027-01-09}', array[pg_temp.person('b')]);
select is(pg_temp.collect(), '-', 'a kind that is off is not sent');
select pg_temp.log_in('b');
select is((select count(*)::int from notices), 5, 'but is in the app');

-- New expenses.
create function pg_temp.save(p_id uuid) returns uuid language sql as $$
  select save_expense(p_id, current_setting('test.trip')::uuid, pg_temp.person('a'), 900, 'Bier', '2027-01-01',
    jsonb_build_array(
      jsonb_build_object('user_id', pg_temp.person('a'), 'times', 1, 'cents', 500),
      jsonb_build_object('user_id', pg_temp.person('b'), 'times', 1, 'cents', 400)));
$$;
select pg_temp.log_in('a');
select pg_temp.save(null);
select is(pg_temp.jobs(), 0, 'no notice of an expense for who did not choose it');
select pg_temp.want('b', 'expense', true);
select set_config('test.expense', pg_temp.save(null)::text, true);
select is(pg_temp.collect(), 'bram expense Reis anna Bier 400 /expenses/ID', 'who shares hears their part');
select pg_temp.save(current_setting('test.expense')::uuid);
select is(pg_temp.jobs(), 0, 'not when it changes');
select pg_temp.want('b', 'expense', false);
select set_config('test.wine', save_expense(null, current_setting('test.trip')::uuid, pg_temp.person('a'), 100, 'Wijn',
  '2027-01-01', jsonb_build_array(jsonb_build_object('user_id', pg_temp.person('a'), 'times', 1, 'cents', 100)))::text, true);
select pg_temp.want('b', 'expense', true);
select pg_temp.want('c', 'expense', true);
select set_config('test.beer', pg_temp.save(null)::text, true);
select is(pg_temp.collect(), 'bram expense Reis anna Bier 400 /expenses/ID', 'the message is about the right expense');
select delete_expense(current_setting('test.beer')::uuid);
select delete_expense(current_setting('test.wine')::uuid);
select pg_temp.log_in('c');
select is((select count(*)::int from notices where kind = 'expense'), 0, 'who does not share hears nothing');
select pg_temp.log_in('a');
select delete_expense(current_setting('test.expense')::uuid);
select pg_temp.log_in('b');
select is((select count(*)::int from notices where kind = 'expense'), 0, 'the notice goes with the expense');

-- Picking the date of a poll.
select pg_temp.log_in('a');
select set_config('test.poll', create_poll('Borrel', '{2027-03-06,2027-03-13}', array[pg_temp.person('b')], false, '{1,2}')::text, true);
select pg_temp.collect();
select pick_poll_date(current_setting('test.poll')::uuid, '2027-03-13');
reset role;
create temporary table picked as select kind, picked_day, picked_days from collect_push(pg_temp.job());
select is((select string_agg(concat_ws(' ', kind, to_char(picked_day, 'DD-MM'), picked_days), ', ') from picked), 'picked 13-03 2', 'says which date was picked');
set local role authenticated;

-- Settling, without access, and another person on the same phone.
select pg_temp.log_in('a');
select set_trip_settled(current_setting('test.trip')::uuid, true);
select is(pg_temp.collect(), 'bram settled Reis anna -400 /expenses/ID/settlement', 'settling opens who pays whom');
select set_trip_settled(current_setting('test.trip')::uuid, false);
select set_access(pg_temp.person('b'), 'expenses', false);
select set_trip_settled(current_setting('test.trip')::uuid, true);
select is(pg_temp.collect(), '-', 'nothing about a service that is off for someone');
select set_access(pg_temp.person('b'), 'expenses', true);
select set_trip_settled(current_setting('test.trip')::uuid, false);
select pg_temp.log_in('c');
select remove_push_phone('https://web.push.apple.com/bram');
select pg_temp.log_in('a');
select set_trip_settled(current_setting('test.trip')::uuid, true);
select is(pg_temp.collect(), 'bram settled Reis anna -400 /expenses/ID/settlement',
  'nobody can remove the phone of someone else');
select set_trip_settled(current_setting('test.trip')::uuid, false);
select pg_temp.log_in('c');
select pg_temp.save_phone('bram');
select set_push_kind('settled', true);
select pg_temp.log_in('a');
select set_trip_settled(current_setting('test.trip')::uuid, true);
select is(pg_temp.collect(), 'bram settled Reis anna 0 /expenses/ID/settlement',
  'a phone gets only what is for who logged in there last');

-- Turning it off on one of two phones.
select pg_temp.log_in('c');
select pg_temp.save_phone('tablet');
select remove_push_phone('https://web.push.apple.com/tablet');
reset role;
select is((select string_agg(split_part(endpoint, '/', 4), ',') from push_phones), 'bram',
  'someone can remove only that phone');
set local role authenticated;
select pg_temp.log_in('a');

-- A job that waited too long, and cleaning up.
select set_trip_settled(current_setting('test.trip')::uuid, false);
select set_trip_settled(current_setting('test.trip')::uuid, true);
reset role;
update private.push_jobs set at = now() - interval '61 minutes' where not collected;
set local role authenticated;
select is(pg_temp.collect(), '-', 'a message that is an hour late is not sent');
reset role;
update private.push_jobs set at = now() - interval '25 hours' where not collected;
set local role authenticated;
select set_trip_settled(current_setting('test.trip')::uuid, false);
select set_trip_settled(current_setting('test.trip')::uuid, true);
reset role;
select is((select count(*)::int from private.push_jobs where at < now() - interval '1 day'), 0, 'old jobs are cleared');
select ok((select count(*) > 0 from private.push_jobs where at > now() - interval '1 day'), 'newer ones are not');
set local role authenticated;

-- Phones that no longer exist, and too many phones.
select set_trip_settled(current_setting('test.trip')::uuid, false);
select set_trip_settled(current_setting('test.trip')::uuid, true);
select set_config('test.job', pg_temp.job()::text, true);
set local role anon;
select forget_push_phones(current_setting('test.job')::uuid, '{https://web.push.apple.com/bram}');
reset role;
select is((select count(*)::int from push_phones), 1, 'a job that is not collected can forget nothing');
set local role authenticated;
select is(pg_temp.collect(), 'bram settled Reis anna 0 /expenses/ID/settlement', 'it is collected');
set local role anon;
select forget_push_phones(gen_random_uuid(), '{https://web.push.apple.com/bram}');
reset role;
select is((select count(*)::int from push_phones), 1, 'nor can a made-up number');
set local role anon;
select forget_push_phones(current_setting('test.job')::uuid, '{https://web.push.apple.com/bram}');
reset role;
select is((select count(*)::int from push_phones), 0, 'afterwards it can');
set local role authenticated;
select pg_temp.log_in('b');
select pg_temp.save_phone('nummer' || number) from generate_series(1, 12) as number;
reset role;
select is((select count(*)::int from push_phones), 10, 'at most ten phones for each person');

-- Visitors, and people who are logged in.
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select is((select count(*)::int from collect_push(gen_random_uuid())), 0, 'a made-up number gives nothing');
select throws_ok($$ select pg_temp.save_phone('x') $$, '42501', null, 'a visitor cannot save a phone');
select throws_ok($$ select set_push_kind('settled', true) $$, '42501', null, 'nor choose anything');
select throws_ok('select * from push_kinds', '42501', null, 'nor see what others chose');
select throws_ok('select * from push_phones', '42501', null, 'nor see one');
select throws_ok('select * from private.push_jobs', '42501', null, 'nor the jobs');
set local role authenticated;
select throws_ok('select * from collect_push(gen_random_uuid())', '42501', null, 'the app cannot collect messages');

select * from finish();
rollback;
