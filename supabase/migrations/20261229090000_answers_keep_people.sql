-- Someone who has answered a date poll can no longer be removed from it, just
-- like someone who is in an expense of a list. Before, their answers were
-- deleted. Deleting a date or the whole poll still deletes its answers.
alter table public.poll_answers
  drop constraint poll_answers_poll_id_user_id_fkey,
  add constraint poll_answers_poll_id_user_id_fkey
    foreign key (poll_id, user_id) references public.poll_members (poll_id, user_id);
