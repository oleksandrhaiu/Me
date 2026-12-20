-- В «Сегодня» по умолчанию только дела: дата и плашка режима включаются в настройках «Дела».
alter table public.settings add column date_in_today boolean not null default false;
alter table public.settings alter column mode_in_today set default false;
update public.settings set mode_in_today = false where mode_in_today;
