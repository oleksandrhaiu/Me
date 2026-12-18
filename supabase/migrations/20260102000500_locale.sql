-- Язык приложения и уведомлений. Пусто — человек ещё не выбирал, тогда берём язык браузера.
alter table public.profiles add column locale text check (locale in ('en', 'uk', 'ru'));
-- Кто уже пользуется приложением, видел его по-русски.
update public.profiles set locale = 'ru';
