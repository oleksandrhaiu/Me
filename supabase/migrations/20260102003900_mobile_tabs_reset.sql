-- Нижнее меню у всех начинается одинаково: Задачи, Привычки, Сон, «Я». Прежний выбор сбрасываем
-- вместе со своим порядком разделов: он общий для телефона и компьютера.
alter table public.settings
  alter column mobile_tabs set default '{tasks,habits,sleep,me}';

update public.settings
  set mobile_tabs = '{tasks,habits,sleep,me}',
      sidebar = sidebar - 'nav';
