-- Новый день начинается в полночь, как на часах, а не в 04:00. Сон от этого не зависит: у ночи своя граница
-- (NIGHT_END в rules/sleep.ts).
alter table public.profiles alter column day_close_time set default '00:00';
update public.profiles set day_close_time = '00:00' where day_close_time = '04:00';
