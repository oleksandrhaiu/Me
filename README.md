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
   npx supabase init
   npx supabase link --project-ref <ref проекта>
   npx supabase db push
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

## Проверки

```bash
npm test
npm run typecheck
npm run lint
```

Тесты миграций и RLS идут на встроенном Postgres (PGlite), Supabase для них не нужен.

## Этапы

- [x] 1. Каркас: база, вход, экраны, PWA-манифест
- [ ] 2. Сон, слоты фокуса, шлюз
- [ ] 3. Игровой таймер и уведомления
- [ ] 4. Привычки, режимы, разблокировщик, закрытие дня
- [ ] 5. PWA, Shortcuts, офлайн
- [ ] 6. Календарь и полировка
