-- Цвета значков (rules/palette.ts): palette — набор bright, calm или theme, colors — свои цвета поверх
-- него: {"done": "#5b95dd"}. Какие ключи бывают, проверяет приложение.
alter table public.settings
  add column palette text not null default 'bright' check (palette in ('bright', 'calm', 'theme')),
  add column colors jsonb not null default '{}' check (jsonb_typeof(colors) = 'object');
