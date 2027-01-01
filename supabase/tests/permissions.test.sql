-- Checks who can reach what, for every table and function at once. Something new
-- that is open to more people than it should be makes this fail.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(9);

create function pg_temp.functions(p_role text, p_schema text) returns text language sql as $$
  select string_agg(proname, ' ' order by proname) from pg_proc
  where pronamespace = p_schema::regnamespace and prorettype <> 'trigger'::regtype
    and has_function_privilege(p_role, oid, 'execute');
$$;
create function pg_temp.tables(p_role text, p_rights text) returns text language sql as $$
  select string_agg(relname, ' ' order by relname) from pg_class
  where relnamespace in ('public'::regnamespace, 'private'::regnamespace) and relkind in ('r', 'v', 'm')
    and has_any_column_privilege(p_role, oid, p_rights);
$$;

select is(pg_temp.functions('anon', 'public'), 'collect_push forget_push_phones ping',
  'a visitor can only keep the database awake and, with a secret number, send a notification');
select ok(not has_schema_privilege('anon', 'private', 'usage'), 'a visitor reaches nothing that is private');
select is(pg_temp.tables('anon', 'select, insert, update, references'), null, 'nor any table');
select is(pg_temp.tables('authenticated', 'insert, references'), null, 'the app adds only with functions');
select is((select string_agg(attrelid::regclass || '.' || attname, ' ') from pg_attribute
    where attrelid in (select oid from pg_class where relnamespace in ('public'::regnamespace, 'private'::regnamespace) and relkind = 'r')
      and attnum > 0 and not attisdropped and has_column_privilege('authenticated', attrelid, attnum, 'update')),
  'profiles.display_name', 'and changes nothing else directly than a name');
select is((select string_agg(relname, ' ') from pg_class
    where relnamespace in ('public'::regnamespace, 'private'::regnamespace) and relkind = 'r'
      and (has_table_privilege('anon', oid, 'delete, truncate') or has_table_privilege('authenticated', oid, 'delete, truncate'))),
  null, 'and empties none');
select is(pg_temp.functions('authenticated', 'private'), 'as_member can_use is_admin is_trip_member my_poll_ids my_trip_ids',
  'of what is private, the app reaches only what the rules for reading need');
select is((select string_agg(relname, ' ') from pg_class
    where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity),
  null, 'every table has rules for who can read what');
select is((select string_agg(proname, ' ') from pg_proc
    where pronamespace in ('public'::regnamespace, 'private'::regnamespace) and prosecdef
      and not coalesce('search_path=""' = any (proconfig), false)),
  null, 'no function with extra rights can be misled by another schema');

select * from finish();
rollback;
