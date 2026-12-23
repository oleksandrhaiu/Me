-- Пропуск дня (rules/habit-week.ts): стрик не сгорает и не растёт. Не больше двух в месяц, это проверяет сервер.
-- «N раз в неделю» отдельного столбца не просит: это ещё один вид habits.schedule, {"times": 3}.
create table public.habit_skips (
  user_id uuid not null references auth.users (id) on delete cascade,
  habit_id uuid not null,
  day_date date not null,
  primary key (habit_id, day_date),
  foreign key (habit_id, user_id) references public.habits (id, user_id) on delete cascade
);
create index habit_skips_user_day_idx on public.habit_skips (user_id, day_date);
alter table public.habit_skips enable row level security;
revoke all on public.habit_skips from anon, authenticated;
grant select on public.habit_skips to authenticated;
grant all on public.habit_skips to service_role;
create policy "own rows are readable" on public.habit_skips
  for select to authenticated using ((select auth.uid()) = user_id);
