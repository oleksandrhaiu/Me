-- Сколько минут игры даёт одно очко. Сами очки у всех считаются одинаково, выбирают только курс.
alter table public.settings
  add column minutes_per_point smallint not null default 3 check (minutes_per_point between 1 and 3);
