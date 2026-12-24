-- Вместо «Обзора» в нижнем меню телефона — «Я»: такой же раздел, как остальные, его можно убрать.
-- Прогресс, друзей и настройки тоже можно поставить вниз.
alter table public.settings
  drop constraint settings_mobile_tabs_check,
  add constraint settings_mobile_tabs_check check (
    cardinality(mobile_tabs) between 1 and 9
    and mobile_tabs <@ array['tasks', 'focus', 'games', 'sleep', 'habits', 'me', 'progress', 'people', 'settings']
  ),
  alter column mobile_tabs set default '{tasks,focus,habits,me}';

-- «Обзор» был у всех, поэтому у всех появляется и «Я».
update public.settings
  set mobile_tabs = array_append(mobile_tabs, 'me')
  where not ('me' = any (mobile_tabs));
