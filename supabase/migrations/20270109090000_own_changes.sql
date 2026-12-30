-- The signal that something changed now says which open app did it, so that app
-- does not get the latest data twice. It is a random text for each time the app
-- starts, which says nothing about the person.
create or replace function private.tell_changed()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  -- Once for each change, which often touches several tables.
  if current_setting('private.told', true) = txid_current()::text then
    return null;
  end if;
  perform set_config('private.told', txid_current()::text, true);
  perform realtime.send(
    jsonb_build_object('by',
      left(nullif(current_setting('request.headers', true), '')::json ->> 'x-app', 36)),
    'changed', 'changes', true
  );
  return null;
exception when others then
  -- Without a signal, the app shows the change a little later. Saving must go on.
  return null;
end;
$$;
