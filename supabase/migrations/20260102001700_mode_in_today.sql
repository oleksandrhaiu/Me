-- Плашка включённого режима дня («Болею» и другие) у даты в «Сегодня». Её можно убрать в настройках.
alter table public.settings add column mode_in_today boolean not null default true;
