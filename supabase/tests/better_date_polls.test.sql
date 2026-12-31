-- Checks choices of several days, maybe with a reason, and picking the date.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(34);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000a006', 'anna@example.com'),
  ('00000000-0000-0000-0000-00000000b006', 'bram@example.com'),
  ('00000000-0000-0000-0000-00000000c006', 'cas@example.com'),
  ('00000000-0000-0000-0000-00000000d006', 'daan@example.com');
update profiles set is_admin = true where display_name = 'daan';
create function pg_temp.person(p_letter text) returns uuid language sql as $$
  select ('00000000-0000-0000-0000-00000000' || p_letter || '006')::uuid;
$$;
create function pg_temp.log_in(p_letter text) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', pg_temp.person(p_letter), 'role', 'authenticated')::text, true);
$$;
create function pg_temp.poll() returns uuid language sql as $$ select current_setting('test.poll')::uuid $$;
create function pg_temp.dates() returns text language sql as $$
  select string_agg(to_char(day, 'DD-MM') || '/' || days, ' ' order by day) from poll_dates where poll_id = pg_temp.poll()
$$;

set local role authenticated;
select pg_temp.log_in('a');

-- Several days.
select set_config('test.poll', create_poll('Weekend weg', '{2027-03-13,2027-03-20}', array[pg_temp.person('b')],
  false, '{2,3}')::text, true);
select is(pg_temp.dates(), '13-03/2 20-03/3', 'a choice can be a weekend or longer');
select add_poll_dates(pg_temp.poll(), '{2027-03-13,2027-03-27}', '{1,2}');
select is(pg_temp.dates(), '13-03/2 20-03/3 27-03/2', 'a day that is already there stays as it was');
select add_poll_dates(pg_temp.poll(), '{2027-04-03}');
select is(pg_temp.dates(), '13-03/2 20-03/3 27-03/2 03-04/1', 'an older app adds single days');
select throws_ok($$ select add_poll_dates(pg_temp.poll(), '{2027-05-01}', '{15}') $$, '23514', null, 'not longer than two weeks');
select throws_ok($$ select add_poll_dates(pg_temp.poll(), '{2027-05-01}', '{0}') $$, '23514', null, 'nor without days');
select add_poll_dates(pg_temp.poll(), '{2027-04-10}', '{1,2,3}');
select is(pg_temp.dates(), '13-03/2 20-03/3 27-03/2 03-04/1 10-04/1', 'lengths without a day do nothing');

-- Maybe.
select answer_poll(pg_temp.poll(), '2027-03-13', null, '  Als ik oppas vind ');
select is((select available is null and reason = 'Als ik oppas vind' from poll_answers), true, 'maybe, with a reason');
select answer_poll(pg_temp.poll(), '2027-03-13', null, ' ');
select is((select reason from poll_answers), null, 'or without one');
select answer_poll(pg_temp.poll(), '2027-03-13', null, 'Weet ik nog niet');
select answer_poll(pg_temp.poll(), '2027-03-13', true);
select is((select available and reason is null from poll_answers), true, 'yes has no reason, also from an older app');
select throws_ok($$ select answer_poll(pg_temp.poll(), '2027-03-13', false, 'Geen zin') $$, '23514', null, 'nor has no');
select throws_ok($$ select answer_poll(pg_temp.poll(), '2027-03-13', null, repeat('x', 201)) $$, '23514', null, 'a reason is short');
select throws_ok($$ select answer_poll(pg_temp.poll(), '2027-03-14', true) $$, '23503', null, 'the second day is not a choice of its own');

-- The rest.
select answer_poll(pg_temp.poll(), '2027-03-20', false);
select answer_rest(pg_temp.poll());
select is((select string_agg(available::text, ',' order by day) from poll_answers), 'true,false,true,true,true',
  'yes to the rest leaves the other answers');
select pg_temp.log_in('b');
select is((select count(*)::int from poll_answers where user_id = auth.uid()), 0, 'only your own');
select pg_temp.log_in('c');
select throws_ok($$ select answer_rest(pg_temp.poll()) $$, '42501', null, 'only on your own polls');

-- Picking.
select throws_ok($$ select pick_poll_date(pg_temp.poll(), '2027-03-13') $$, '42501', null, 'someone else cannot pick');
select pg_temp.log_in('b');
select throws_ok($$ select pick_poll_date(pg_temp.poll(), '2027-03-13') $$, '42501', null, 'nor who did not make it');
select pg_temp.log_in('a');
select throws_ok($$ select pick_poll_date(pg_temp.poll(), '2027-03-14') $$, 'P0002', null, 'only a date of the poll');
select pick_poll_date(pg_temp.poll(), '2027-03-13');
select pick_poll_date(pg_temp.poll(), '2027-03-13');
select is((select string_agg(day::text, ',') from poll_dates where picked), '2027-03-13', 'who made it picks');
select is((select count(*)::int from notices where kind = 'picked'), 0, 'and does not hear it');
select pg_temp.log_in('b');
select is((select count(*)::int from notices where kind = 'picked'), 1, 'the others do, once');
select pg_temp.log_in('d');
select pick_poll_date(pg_temp.poll(), '2027-03-20');
select is((select string_agg(day::text, ',') from poll_dates where picked), '2027-03-20', 'an admin can pick another');
select pg_temp.log_in('b');
select is((select count(*)::int from notices where kind = 'picked'), 1, 'which replaces the notice');
select pg_temp.log_in('a');
select is((select count(*)::int from notices where kind = 'picked'), 1, 'and now who made it hears it too');
select pick_poll_date(pg_temp.poll(), null);
select is((select count(*)::int from poll_dates where picked), 0, 'it can be undone');
select pg_temp.log_in('b');
select is((select count(*)::int from notices where kind = 'picked'), 0, 'with its notices');
select pg_temp.log_in('d');
select pick_poll_date(pg_temp.poll(), '2027-03-27');
select delete_poll_date(pg_temp.poll(), '2027-04-03');
select pg_temp.log_in('b');
select is((select count(*)::int from notices where kind = 'picked'), 1, 'deleting another date changes nothing');
select pg_temp.log_in('d');
select delete_poll_date(pg_temp.poll(), '2027-03-27');
select pg_temp.log_in('b');
select is((select count(*)::int from notices where kind = 'picked'), 0, 'deleting the picked one does');

-- One poll does not touch another, nor the other notices.
select pg_temp.log_in('a');
select set_config('test.other', create_poll('Borrel', '{2027-05-01,2027-05-02}', array[pg_temp.person('b')])::text, true);
select pick_poll_date(current_setting('test.other')::uuid, '2027-05-01');
select pick_poll_date(pg_temp.poll(), '2027-03-13');
select pick_poll_date(pg_temp.poll(), '2027-03-20');
select is((select string_agg(to_char(day, 'DD-MM'), ' ' order by day) from poll_dates where picked), '20-03 01-05',
  'every poll has its own date');
select pg_temp.log_in('b');
select is((select string_agg(kind, ',' order by poll_id = pg_temp.poll() desc, id) from notices), 'added,picked,added,picked',
  'and its own notices');
select pg_temp.log_in('d');
select delete_poll_date(pg_temp.poll(), '2027-03-20');
select pg_temp.log_in('b');
select is((select string_agg(kind, ',' order by poll_id = pg_temp.poll() desc, id) from notices), 'added,added,picked',
  'deleting the picked date takes only that notice');
select pg_temp.log_in('d');
select set_poll_deleted(pg_temp.poll(), true);
select throws_ok($$ select pick_poll_date(pg_temp.poll(), '2027-03-13') $$, 'P0001', null, 'no picking in the trash');
select pg_temp.log_in('a');
select throws_ok($$ select pick_poll_date(pg_temp.poll(), null) $$, 'P0001', null, 'nor undoing it');
select pg_temp.log_in('b');
select throws_ok($$ update poll_dates set picked = true $$, '42501', null, 'nobody can write past the functions');

select * from finish();
rollback;
