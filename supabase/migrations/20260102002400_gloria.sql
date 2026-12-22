-- Новое оформление по умолчанию: тема «Глория» и спокойный вид. Кто оформление не трогал,
-- получает его тоже, выбранное руками не меняется.
alter table public.settings
  alter column look set default 'minimal',
  alter column theme set default 'gloria';

update public.settings
set look = 'minimal', theme = 'gloria'
where look = 'live' and theme = 'kunzite' and accent is null;
