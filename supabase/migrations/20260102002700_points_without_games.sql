-- score — очки есть, игр нет.
alter table public.settings
  drop constraint settings_points_mode_check,
  add constraint settings_points_mode_check
    check (points_mode in ('points', 'score', 'tracker', 'tasks'));
