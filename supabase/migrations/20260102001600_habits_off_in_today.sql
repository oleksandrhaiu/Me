-- Привычки живут в своём разделе, в «Сегодня» по умолчанию только дела. Выключаем и тем, кто
-- уже есть: включить обратно можно в настройках «Дела».
alter table public.settings alter column habits_in_today set default false;
update public.settings set habits_in_today = false where habits_in_today;
