-- Ответы теста сна и график, к которому человек идёт шагами. Форму проверяет приложение
-- (rules/sleep-plan.ts, readPlan).
alter table public.settings
  add column sleep_plan jsonb not null default '{}';
