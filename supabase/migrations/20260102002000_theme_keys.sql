-- Список тем живёт в приложении (rules/appearance.ts), база проверяет только вид ключа:
-- новая тема больше не требует менять базу.
alter table public.settings
  drop constraint settings_theme_check,
  add constraint settings_theme_check check (theme ~ '^[a-z][a-z0-9-]{1,23}$');
