-- The same rules as before, but the database looks up once per question which
-- lists someone is on, instead of again for every row.
create function private.my_trip_ids()
returns setof uuid
language sql stable security definer set search_path = ''
as $$
  select trip_id from public.trip_members where user_id = (select auth.uid());
$$;
revoke execute on function private.my_trip_ids() from public, anon;
grant execute on function private.my_trip_ids() to authenticated;

alter policy "Members and admins can see expenses" on public.expenses
  using ((select private.is_admin()) or trip_id = any (array(select private.my_trip_ids())));
alter policy "Members and admins can see shares" on public.expense_shares
  using ((select private.is_admin()) or trip_id = any (array(select private.my_trip_ids())));
alter policy "Members and admins can see the log" on public.trip_log
  using ((select private.is_admin()) or trip_id = any (array(select private.my_trip_ids())));
