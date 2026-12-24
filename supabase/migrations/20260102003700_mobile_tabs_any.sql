-- В нижнее меню телефона можно поставить сколько угодно разделов: чем их больше, тем меню компактнее.
alter table public.settings
  drop constraint settings_mobile_tabs_check,
  add constraint settings_mobile_tabs_check check (
    cardinality(mobile_tabs) between 1 and 6
    and mobile_tabs <@ array['tasks', 'focus', 'games', 'sleep', 'habits', 'me']
  );
