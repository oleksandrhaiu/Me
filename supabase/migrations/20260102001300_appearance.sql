-- Оформление аккаунта (rules/appearance.ts): look — live или minimal, theme — тема из списка,
-- accent — свой цвет акцента поверх темы (#rrggbb) или null. Идёт за человеком на все устройства.
alter table public.settings
  add column look text not null default 'live' check (look in ('live', 'minimal')),
  add column theme text not null default 'kunzite'
    check (theme in ('kunzite', 'ocean', 'mint', 'coral', 'rose', 'graphite')),
  add column accent text check (accent ~ '^#[0-9a-f]{6}$');
