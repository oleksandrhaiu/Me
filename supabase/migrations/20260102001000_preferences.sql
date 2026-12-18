-- Очки за дело: 0 — мелочь без очков, 2 — вполсилы, например дело с ИИ.
alter table public.focus_tasks
  drop constraint focus_tasks_difficulty_check,
  add constraint focus_tasks_difficulty_check
    check (difficulty in ('none', 'light', 'easy', 'medium', 'hard'));

alter table public.settings
  -- points — очки открывают игры; tracker — очков нет, игры только считаются; tasks — без очков
  -- и без игр, только дела, привычки и сон.
  add column points_mode text not null default 'points'
    check (points_mode in ('points', 'tracker', 'tasks')),
  -- Спрашивать очки при создании дела.
  add column ask_points boolean not null default false,
  -- Привычки и в «Сегодня», не только в своём разделе.
  add column habits_in_today boolean not null default true,
  -- Разделы в нижнем меню телефона, остальное — под «Ещё».
  add column mobile_tabs text[] not null default '{tasks,focus,habits}'
    check (
      cardinality(mobile_tabs) between 1 and 3
      and mobile_tabs <@ array['tasks', 'focus', 'games', 'sleep', 'habits', 'me']
    );

-- Привычка, которая отмечается сама: wake — когда «Встаю» нажато вовремя.
alter table public.habits add column link text check (link in ('wake'));
