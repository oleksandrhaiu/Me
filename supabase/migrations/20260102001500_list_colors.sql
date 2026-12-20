-- Цвет списка и папки вместо эмодзи (rules/list-color.ts): null — без цвета. Старые эмодзи
-- остаются в базе, но приложение их больше не показывает.
alter table public.task_lists
  add column color text check (color in ('violet', 'blue', 'teal', 'green', 'amber', 'coral', 'rose', 'slate'));
alter table public.list_folders
  add column color text check (color in ('violet', 'blue', 'teal', 'green', 'amber', 'coral', 'rose', 'slate'));
