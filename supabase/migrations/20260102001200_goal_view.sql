-- Цель дня в «Делах»: plan — тихая строка плана под заголовком, games — плашка с играми всплывает
-- после выполненного дела, off — нигде. day_plan — свой план очков на день, только для показа:
-- хороший день, стрик и игры считаются по общим правилам.
alter table public.settings
  add column goal_view text not null default 'plan' check (goal_view in ('plan', 'games', 'off')),
  add column day_plan int not null default 30 check (day_plan between 10 and 100);
