-- Checks dividing an expense by percentage, and what the record says about it.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(7);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a9', 'anna@example.com'),
  ('00000000-0000-0000-0000-0000000000b9', 'bram@example.com');
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000000a9","role":"authenticated"}', true);

create function pg_temp.save(p_id uuid, p_anna integer, p_bram integer, p_in_percent boolean)
returns uuid language sql as $$
  select save_expense(p_id, (select id from trips where name = 'Vakantie'),
    '00000000-0000-0000-0000-0000000000a9', 100, 'Huisje', '2026-01-01',
    jsonb_build_array(
      jsonb_build_object('user_id', '00000000-0000-0000-0000-0000000000a9', 'times', p_anna, 'cents', 25),
      jsonb_build_object('user_id', '00000000-0000-0000-0000-0000000000b9', 'times', p_bram, 'cents', 75)),
    p_in_percent);
$$;
create function pg_temp.last_line() returns text language sql as $$
  select kind || ' ' || count(*) over () from trip_log
  where kind in ('shares', 'percentages') order by id desc limit 1;
$$;

set local role authenticated;
select create_trip('Vakantie', array['00000000-0000-0000-0000-0000000000b9']::uuid[]);
select throws_ok('select pg_temp.save(null, 2500, 7499, true)', '23514', null, 'less than 100% is refused');
select throws_ok('select pg_temp.save(null, 2500, 7501, true)', '23514', null, 'more than 100% is refused');
select lives_ok('select pg_temp.save(null, 2500, 7500, true)', 'exactly 100% is allowed');
select is(pg_temp.last_line(), 'percentages 1', 'the record has the percentages');
select pg_temp.save((select id from expenses), 2500, 7500, true);
select is(pg_temp.last_line(), 'percentages 1', 'saving without a change adds no line');
select pg_temp.save((select id from expenses), 1, 3, false);
select is(pg_temp.last_line(), 'shares 2', 'the record has the change to whole parts');
select is((select in_percent from expenses), false, 'an expense can change back');

select * from finish();
rollback;
