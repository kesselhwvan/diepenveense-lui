-- Everyone can sign off right away, also while a list has no expenses. Who then
-- adds one after all is no longer ready, so the others hear it when they are.
create function private.not_ready_anymore()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  update public.trip_members set ready = false
  where trip_id = new.trip_id and user_id = auth.uid() and ready;
  if found then
    -- Also takes back the notice that everyone is ready.
    perform private.notify_ready(new.trip_id);
  end if;
  return null;
end;
$$;
revoke execute on function private.not_ready_anymore() from public, anon, authenticated;
create trigger not_ready_anymore after insert on public.expenses
  for each row execute function private.not_ready_anymore();
