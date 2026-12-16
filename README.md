# Me

Личная система баланса: игры становятся заслуженной наградой с лимитом времени.
Игровой шлюз открывается, когда соблюдён режим сна и закрыты все задачи дня.

> Сначала дисциплина — потом дофамин.

**Стек:** Next.js, TypeScript, Tailwind, Supabase, Vitest.

## Запуск

1. Создайте проект в [Supabase](https://supabase.com/dashboard).
2. Примените миграции:
   ```bash
   npx supabase login
   npx supabase link --project-ref <ref проекта>
   npx supabase db push --remote
   ```
3. В Authentication → Users добавьте себя (почта и пароль), а в настройках
   Authentication отключите регистрацию новых пользователей. Пользователя
   создавайте после миграций: профиль и настройки заводит триггер.
4. Заполните ключи и запустите:
   ```bash
   cp .env.example .env.local
   npm install
   npm run dev
   ```

## Публикация и уведомления

Уведомления по расписанию шлёт сервер, поэтому приложение должно быть опубликовано.

1. Импортируйте репозиторий в [Vercel](https://vercel.com/new) и перенесите туда
   все переменные из `.env.local`. `VAPID_SUBJECT` — адрес приложения на Vercel.
2. В Supabase → SQL Editor сохраните адрес и секрет для планировщика
   (`cron_secret` совпадает с `CRON_SECRET`):
   ```sql
   select vault.create_secret('https://адрес-приложения', 'app_url');
   select vault.create_secret('значение CRON_SECRET', 'cron_secret');
   ```
3. На iPhone откройте сайт в Safari, добавьте его на экран «Домой» и включите
   уведомления в настройках приложения.

## Проверки

```bash
npm test
npm run typecheck
npm run lint
```

Тесты миграций и RLS идут на встроенном Postgres (PGlite), Supabase для них не нужен.

## Этапы

- [x] 1. Каркас: база, вход, экраны, PWA-манифест
- [x] 2. Сон, слоты фокуса, шлюз
- [x] 3. Игровой таймер и уведомления
- [x] 4. Привычки, режимы, разблокировщик, закрытие дня
- [x] 5. PWA, Shortcuts, офлайн
- [x] 6. Календарь и полировка
