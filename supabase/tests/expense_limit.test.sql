-- Checks that an expense cannot be higher than 10,000 euros.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(4);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a7', 'anna@example.com');
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000000a7","role":"authenticated"}', true);

create function pg_temp.save(p_id uuid, p_cents integer) returns uuid language sql as $$
  select save_expense(p_id, (select id from trips where name = 'Vakantie'),
    '00000000-0000-0000-0000-0000000000a7', p_cents, 'Huisje', '2026-01-01',
    jsonb_build_array(jsonb_build_object(
      'user_id', '00000000-0000-0000-0000-0000000000a7', 'times', 1, 'cents', p_cents)));
$$;

set local role authenticated;
select create_trip('Vakantie', '{}');
select lives_ok('select pg_temp.save(null, 1000000)', 'exactly 10,000 euros is allowed');
select throws_ok('select pg_temp.save(null, 1000001)', '23514', null, 'one cent more is refused');
select throws_ok('select pg_temp.save((select id from expenses), 1000001)', '23514', null,
  'an expense cannot be raised above the limit');
select is((select max(cents) from expenses), 1000000, 'the expense is unchanged');

select * from finish();
rollback;
