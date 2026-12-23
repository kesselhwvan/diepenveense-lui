-- Lets the scheduled GitHub Action run a query, so Supabase does not pause the
-- project. It reveals nothing.
create function public.ping()
returns boolean
language sql stable set search_path = ''
as $$ select true $$;

revoke execute on function public.ping() from public;
grant execute on function public.ping() to anon, authenticated;
