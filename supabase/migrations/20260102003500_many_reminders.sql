-- Напоминаний сколько угодно: у привычки — времена дня, у задачи — за сколько минут до срока (rules/repeat.ts).
-- Прежние столбцы remind_at и remind_minutes остаются пустыми: их больше не читают.
alter table public.habits
  add column remind_times time[] not null default '{}'
    constraint habits_remind_times_count check (cardinality(remind_times) <= 24);
update public.habits set remind_times = array[remind_at] where remind_at is not null;

alter table public.focus_tasks
  add column reminds int[] not null default '{}'
    constraint focus_tasks_reminds_known check (reminds <@ array[0, 5, 10, 15, 30, 60, 120, 1440, 2880]),
  add constraint focus_tasks_reminds_time check (cardinality(reminds) = 0 or due_time is not null);
update public.focus_tasks set reminds = array[remind_minutes]
  where remind_minutes is not null and due_time is not null;
