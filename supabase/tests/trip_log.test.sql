-- Checks that every saved change to a list is recorded, and who can see that.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(20);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a8', 'anna@example.com'),
  ('00000000-0000-0000-0000-0000000000b8', 'bram@example.com'),
  ('00000000-0000-0000-0000-0000000000c8', 'cas@example.com'),
  ('00000000-0000-0000-0000-0000000000d8', 'daan@example.com');
update profiles set is_admin = true where id = '00000000-0000-0000-0000-0000000000d8';

create function pg_temp.person(p_letter text) returns uuid language sql as $$
  select ('00000000-0000-0000-0000-0000000000' || p_letter || '8')::uuid;
$$;
create function pg_temp.log_in(p_letter text) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', pg_temp.person(p_letter), 'role', 'authenticated')::text, true);
$$;
create function pg_temp.trip() returns uuid language sql as $$
  select current_setting('test.trip')::uuid;
$$;
create function pg_temp.expense() returns uuid language sql as $$
  select current_setting('test.expense')::uuid;
$$;
create function pg_temp.save(p_id uuid, p_cents integer, p_description text, p_letters text[])
returns uuid language sql as $$
  select save_expense(p_id, pg_temp.trip(), pg_temp.person('a'), p_cents, p_description, '2026-01-01',
    (select jsonb_agg(jsonb_build_object(
      'user_id', pg_temp.person(letter), 'times', 1, 'cents', p_cents / cardinality(p_letters)))
    from unnest(p_letters) as letter));
$$;
-- The kinds of the lines after the last call, in order.
create function pg_temp.new_lines() returns text language plpgsql as $$
declare
  v_kinds text;
begin
  select string_agg(kind, ',' order by id) into v_kinds from trip_log
  where id > coalesce(nullif(current_setting('test.seen', true), ''), '0')::bigint;
  perform set_config('test.seen', coalesce(max(id), 0)::text, true) from trip_log;
  return v_kinds;
end;
$$;

set local role authenticated;
select pg_temp.log_in('a');
select set_config('test.trip', create_trip('Vakantie', array[pg_temp.person('b')])::text, true);
select is(pg_temp.new_lines(), 'created,members', 'a new list');
select set_config('test.expense', pg_temp.save(null, 100, 'Bier', '{a}')::text, true);
select is(pg_temp.new_lines(), 'added,cents,payer,date,shares', 'a new expense');
select pg_temp.save(pg_temp.expense(), 100, 'Bier', '{a}');
select is(pg_temp.new_lines(), null, 'saving without a change');

select pg_temp.log_in('b');
select pg_temp.save(pg_temp.expense(), 100, 'Wijn', '{a}');
select is(pg_temp.new_lines(), 'description', 'only the changed property');
select is((select user_id from trip_log order by id desc limit 1), pg_temp.person('b'),
  'the person who made the change');
select pg_temp.save(pg_temp.expense(), 200, 'Wijn', '{a,b}');
select is(pg_temp.new_lines(), 'cents,shares', 'two changed properties');
select is((select value from trip_log order by id desc limit 1),
  jsonb_build_object(pg_temp.person('a'), 1, pg_temp.person('b'), 1), 'the new shares');

select update_trip(pg_temp.trip(), 'Reis', '{}', '{}');
select is(pg_temp.new_lines(), 'name', 'a new name');
select pg_temp.log_in('c');
select is((select count(*)::int from trip_log), 0, 'someone who is not on the list sees nothing');
select join_trip(pg_temp.trip());
select is((select value from trip_log order by id desc limit 1),
  jsonb_build_array(pg_temp.person('c')), 'someone who joins');
select update_trip(pg_temp.trip(), 'Reis', '{}', array[pg_temp.person('c')]);
select pg_temp.log_in('a');
select set_trip_locked(pg_temp.trip(), true);
select set_trip_locked(pg_temp.trip(), false);
select is(pg_temp.new_lines(), 'added,removed,locked,locked', 'joining, leaving, locking and unlocking');
select delete_expense(pg_temp.expense());
select is(pg_temp.new_lines(), 'deleted', 'a deleted expense');
select is((select count(*)::int from trip_log where expense_id = pg_temp.expense()), 9,
  'the lines of a deleted expense stay');
select pg_temp.save(null, 300, 'Taxi', '{a}');
select set_trip_settled(pg_temp.trip(), true);
select is(pg_temp.new_lines(), 'added,cents,payer,date,shares,settled', 'settling');

select throws_ok($$ insert into trip_log (trip_id, kind) values (pg_temp.trip(), 'x') $$, '42501',
  null, 'nobody can write lines');
select throws_ok('update trip_log set kind = kind', '42501', null, 'nobody can change lines');
select throws_ok('delete from trip_log', '42501', null, 'nobody can delete lines');

select pg_temp.log_in('d');
select set_trip_deleted(pg_temp.trip(), true);
select is(pg_temp.new_lines(), 'deleted', 'an admin sees the lines, also in the trash');
select erase_trips(array[pg_temp.trip()]);
select is((select count(*)::int from trip_log), 0, 'emptying the trash deletes the lines');

set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select throws_ok('select * from trip_log', '42501', null, 'a visitor sees nothing');

select * from finish();
rollback;
