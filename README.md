<div align="center">

<img src="docs/icon.png" width="96" alt="">

# Kunzite

**Игры за сделанные дела.** Дела, фокус и привычки дают очки, одно очко — до 3 минут игры, курс выбираешь сам.

[Открыть в браузере](https://me-ivory-rho.vercel.app) · [Скачать для Mac](https://github.com/oleksandrhaiu/Me/releases/latest) · [Запустить у себя](#запустить-у-себя)

<img src="docs/today.webp" alt="Экран «Сегодня»: дела, подзадачи и цель дня">

</div>

## Как это работает

1. Записываешь дела и делаешь их, с таймером фокуса или без.
2. За дела, фокус и привычки идут очки.
3. Набрал 30 очков и выспался — игры открыты. Время считается по курсу, но не больше дневного лимита.

Жёсткой блокировки нет: приложение считает время и предупреждает, а решаешь ты.

## Что внутри

| | |
| --- | --- |
| **Дела** | Списки, подзадачи, даты, метки, заметки с разметкой и картинками |
| **Фокус** | Помодоро и секундомер, история по дням |
| **Игры** | Полка с обложками, таймер, предупреждения за 10 и 2 минуты |
| **Сон** | Отбой и подъём кнопкой, график под тебя |
| **Карты** | Учебные планы на холсте, готовые «Фронтенд» и «Бэкенд», связь с делами |
| **Друзья** | Очки и серии только у тех, кого принял сам. Названия дел не видит никто |

<table>
  <tr>
    <td><img src="docs/map.webp" alt="Карта «Фронтенд»"></td>
    <td><img src="docs/maps.webp" alt="Список карт"></td>
  </tr>
  <tr>
    <td><img src="docs/focus.webp" alt="Фокус"></td>
    <td><img src="docs/sleep.webp" alt="Сон"></td>
  </tr>
</table>

## Приложение

### Mac

То же самое в своём окне, плюс таймер в строке меню и системные уведомления. Подходит для
Apple Silicon и Intel, macOS 12 и новее. Вставь в Терминал:

```bash
curl -fsSL https://raw.githubusercontent.com/oleksandrhaiu/Me/main/install.sh | bash
```

[Скрипт](install.sh) скачает последнюю версию и положит её в «Программы».

<details>
<summary>Или скачать файлом</summary>

1. Скачай `Kunzite.dmg` со страницы [выпусков](https://github.com/oleksandrhaiu/Me/releases/latest)
   и перетащи Kunzite в «Программы».
2. Приложение не подписано платным ключом Apple, поэтому в первый раз macOS его не откроет. Зайди в
   «Системные настройки → Конфиденциальность и безопасность» и нажми «Всё равно открыть».

</details>

Крестик прячет окно, таймер остаётся в строке меню. Выйти совсем — <kbd>⌘Q</kbd>.

### Windows

Windows 10 и 11. Таймер виден в названии окна на панели задач. Вставь в PowerShell:

```powershell
irm https://raw.githubusercontent.com/oleksandrhaiu/Me/main/install.ps1 | iex
```

<details>
<summary>Или скачать файлом</summary>

1. Скачай `Kunzite-Setup.exe` со страницы [выпусков](https://github.com/oleksandrhaiu/Me/releases/latest)
   и открой его.
2. Приложение не подписано платным ключом, поэтому Windows может показать синее окно. Нажми
   «Подробнее» → «Выполнить в любом случае».

</details>

Крестик прячет окно, значок остаётся у часов. Выйти совсем — правой кнопкой по нему.

Новые функции сайта появляются в приложении сами, и на Mac, и на Windows.

### Телефон

На iPhone открой сайт в Safari и нажми «Поделиться → На экран „Домой“». На Android —
«Установить приложение» в меню браузера.

## Запустить у себя

Нужны Node.js 24 и бесплатный проект в [Supabase](https://supabase.com/dashboard).

```bash
git clone https://github.com/oleksandrhaiu/Me.git && cd Me
npm install
cp .env.example .env.local        # вписать ключи, подсказки внутри

npx supabase login
npx supabase link --project-ref <ref проекта>
npx supabase db push --remote     # создать таблицы

npm run dev                       # http://localhost:3000
```

Для входа через Google включи его в Supabase: Authentication → Sign In / Providers. Там же, в URL
Configuration, добавь адрес `http://localhost:3000/auth/confirm`. Можно и без Google: создай себе
пользователя с паролем в Authentication → Users, но только после таблиц.

<details>
<summary>Публикация и уведомления по расписанию</summary>

1. Импортируй репозиторий в [Vercel](https://vercel.com/new) и перенеси туда все переменные из
   `.env.local`. `VAPID_SUBJECT` — адрес приложения на Vercel.
2. Добавь `https://адрес-приложения/auth/confirm` в URL Configuration в Supabase.
3. В Supabase → SQL Editor сохрани адрес и секрет для планировщика, он должен совпадать
   с `CRON_SECRET`:
   ```sql
   select vault.create_secret('https://адрес-приложения', 'app_url');
   select vault.create_secret('значение CRON_SECRET', 'cron_secret');
   ```

</details>

<details>
<summary>Своё приложение</summary>

Нужен [Rust](https://rustup.rs), на Mac ещё Xcode Command Line Tools, на Windows — Visual Studio
Build Tools. Адрес сайта задаётся при сборке:

```bash
ME_APP_URL=https://адрес-приложения npx @tauri-apps/cli@2 build
```

На GitHub то же делает [desktop.yml](.github/workflows/desktop.yml): адрес возьмёт из переменной
репозитория `ME_APP_URL`, а тег `v0.3.0` выпустит версию.

</details>

## Устройство

Next.js и TypeScript, Tailwind, Supabase (Postgres, вход, Row Level Security), Vercel, Tauri для Mac.

- Время ставит только сервер, часы устройства на очки не влияют.
- Строки каждого защищены в самой базе, удаление аккаунта стирает всё.
- Правила заработка — обычные функции с тестами в [src/lib/rules](src/lib/rules).

```
src/app          экраны и API
src/components   интерфейс
src/lib/rules    правила: очки, сон, игры, карты
src-tauri        приложение для Mac
supabase         таблицы и доступ
```

```bash
npm test && npm run typecheck && npm run lint
```

Тесты базы идут на встроенном Postgres, Supabase для них не нужен.

## Лицензия

[MIT](LICENSE): пользуйся, меняй, делай своё. Картинки карт — CC0 со StockSnap, rawpixel и Wikimedia
Commons. Обложки игр не хранятся в репозитории и принадлежат их владельцам.
