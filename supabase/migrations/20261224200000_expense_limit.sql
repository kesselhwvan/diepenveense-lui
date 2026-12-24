-- One expense can be at most 10,000 euros. "Not valid" leaves older expenses
-- alone: the rule only counts when an expense is added or changed.
-- Keep this number in step with src/features/expenses/money.ts.
alter table public.expenses
  add constraint expenses_cents_limit check (cents <= 1000000) not valid;
