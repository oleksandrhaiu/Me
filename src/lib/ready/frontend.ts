/** Разбор строк — в parseReady (rules/roadmap-import.ts). Тексты свои, чужие материалы только по ссылкам. */
export const FRONTEND = `# Как работает веб | Что происходит между вводом адреса и готовой страницей | @internet@VlNNwIEDWqQXtqkHWJYzC
- !Путь запроса | Браузер узнаёт адрес сервера, открывает соединение и получает HTML. Умей рассказать это по шагам | https://developer.mozilla.org/ru/docs/Learn_web_development/Getting_started/Web_standards/How_the_web_works @how-does-the-internet-work@yCnn-NfSxIybUQ2iTuUGq
- !HTTP | Методы, коды ответа, заголовки. Открой вкладку Network и разбери один запрос целиком | https://developer.mozilla.org/ru/docs/Web/HTTP/Guides/Overview @what-is-http@R12sArWVpbIs_PHxBqVaR
- Домены и DNS | Как имя превращается в IP-адрес и что такое записи A и CNAME | https://developer.mozilla.org/ru/docs/Learn_web_development/Howto/Web_mechanics/What_is_a_domain_name @dns-and-how-it-works@hkxw9jPGYphmjhTjw8766
- +Как браузер рисует страницу | DOM, стили, раскладка, отрисовка. Отсюда растут все советы по скорости | https://developer.mozilla.org/ru/docs/Web/Performance/Guides/How_browsers_work @browsers-and-how-they-work@P82WFaTPgQEPNp5IIuZ1Y
# HTML | Скелет страницы и смысл каждого куска | @html@yWG2VUkaF5IJVVut6AiSy
- !Семантика | header, nav, main, article, button вместо div на всё. Так страницу понимают поиск и скринридеры | https://developer.mozilla.org/ru/docs/Glossary/Semantics
- !Формы | Поля, подписи, проверка без JavaScript, отправка | https://developer.mozilla.org/ru/docs/Learn_web_development/Extensions/Forms
- Картинки и медиа | alt, srcset, ленивая загрузка, современные форматы | https://developer.mozilla.org/ru/docs/Web/HTML/Guides/Responsive_images
- Мета-теги и SEO | title, description, Open Graph: как страница выглядит в поиске и в чате | https://developer.mozilla.org/ru/docs/Web/HTML/Reference/Elements/meta
- !Практика: страница о себе | Без CSS. Проверь её валидатором и пройди с клавиатуры | https://validator.w3.org/
# CSS | Внешний вид на любом экране | @css@ZhJhf1M2OphYbEmduFq-9
- !Основа | Без этого остальное кажется магией
  - !Селекторы и специфичность | Почему одно правило побеждает другое | https://developer.mozilla.org/ru/docs/Web/CSS/Guides/Cascade/Specificity
  - !Блочная модель | content, padding, border, margin и box-sizing | https://web.dev/learn/css/box-model?hl=ru
  - Позиционирование и слои | relative, absolute, sticky, z-index | https://developer.mozilla.org/ru/docs/Web/CSS/Reference/Properties/position
- !Раскладка | Почти любой макет собирается из этих двух
  - !Flexbox | Ряды и колонки. Пройди игру до конца | https://flexboxfroggy.com/#ru
  - !Grid | Сетки страниц и карточек | https://cssgridgarden.com/#ru
- !Адаптивность | Сначала телефон, потом медиазапросы, clamp и контейнерные запросы | https://web.dev/learn/design?hl=ru
- Переменные и темы | Цвета и отступы в одном месте, тёмная тема | https://developer.mozilla.org/ru/docs/Web/CSS/Guides/Cascading_variables/Using_custom_properties
- Анимации | transition, keyframes. Двигай только transform и opacity | https://web.dev/learn/css/animations?hl=ru
- !Практика: вёрстка макета | Возьми макет лендинга и собери его без библиотек для телефона и компьютера
# JavaScript | Самый важный этап, не торопись | @javascript@ODcfFEorkfJNupoQygM53
- !Язык | Пиши руками каждый пример
  - !Типы, условия, циклы | Первые главы учебника с задачами | https://developer.mozilla.org/ru/docs/Web/JavaScript/Guide/Grammar_and_types
  - !Функции и замыкания | Почему функция помнит переменные вокруг | https://developer.mozilla.org/ru/docs/Web/JavaScript/Guide/Closures
  - !Объекты и массивы | map, filter, reduce, деструктуризация | https://developer.mozilla.org/ru/docs/Web/JavaScript/Reference/Global_Objects/Array
  - Классы и this | Что такое this и когда он теряется | https://developer.mozilla.org/ru/docs/Web/JavaScript/Reference/Operators/this
- !Браузер | Как код управляет страницей
  - !DOM | Найти, создать, изменить элемент | https://developer.mozilla.org/ru/docs/Web/API/Document_Object_Model/Introduction
  - !События | Всплытие, делегирование, отмена действия | https://developer.mozilla.org/ru/docs/Learn_web_development/Core/Scripting/Events
  - Хранилище | localStorage, cookie и что в них класть нельзя | https://developer.mozilla.org/ru/docs/Web/API/Web_Storage_API/Using_the_Web_Storage_API
- !Асинхронность | Без неё не загрузить ни одного списка
  - !Промисы и async/await | И обязательно обработка ошибок | https://developer.mozilla.org/ru/docs/Web/JavaScript/Guide/Using_promises
  - !fetch | Запрос, загрузка, ошибка, пустой ответ: четыре состояния экрана | https://developer.mozilla.org/ru/docs/Web/API/Fetch_API/Using_Fetch
  - +Цикл событий | В каком порядке выполнится код | https://developer.mozilla.org/ru/docs/Web/JavaScript/Reference/Execution_model
- !Практика: приложение погоды | Поиск города, запрос к открытому API, история в localStorage | https://open-meteo.com/
# Инструменты | То, чем пользуются каждый день
- !Git | commit, branch, merge, как отменить ошибку | https://git-scm.com/book/ru/v2 @git@R_I4SGYqLk5zze5I1zS_E
- !GitHub | Репозиторий, pull request, README | https://docs.github.com/ru/get-started @github@qmTVMJDsEhNIkiwE_UTYu
- !npm | package.json, версии, скрипты | https://docs.npmjs.com/about-npm @npm@ib_FHinhrw8VuSet-xMF7
- !DevTools | Инспектор, сеть, точки останова вместо console.log | https://developer.chrome.com/docs/devtools?hl=ru @devtools-usage@JWU9jc12_ewaIKt3qWLcp
- Vite | Быстрый старт проекта и сборка | https://vite.dev/guide/ @vite@0Awx3zEI5_gYEIrD7IVX6
- ESLint и Prettier | Ошибки видно сразу, о стиле никто не спорит | https://eslint.org/docs/latest/use/getting-started @eslint@NFjsI712_qP0IOmjuqXar
# TypeScript | Ошибки видно до запуска | @type-checkers@NQ95TJCe3E1IwEuBa__D6
- !Типы на каждый день | Объекты, объединения, необязательные поля | https://www.typescriptlang.org/docs/handbook/2/everyday-types.html
- !Сужение типов | Как TypeScript понимает проверки в коде | https://www.typescriptlang.org/docs/handbook/2/narrowing.html
- Дженерики | Функции, которые работают с любым типом | https://www.typescriptlang.org/docs/handbook/2/generics.html
- Утилитарные типы | Partial, Pick, Omit, Record | https://www.typescriptlang.org/docs/handbook/utility-types.html
- !Практика: перевод проекта | Перепиши приложение погоды на TypeScript в строгом режиме
# React | Один фреймворк, но хорошо | @learn-a-framework@eXezX7CVNyC1RuyU_I4yP
- !Основа | Мысли состоянием, а не командами | @react@SGDf_rbfmFSHlxI-Czzlz
  - !Компоненты и props | Разбей экран на части | https://ru.react.dev/learn/your-first-component
  - !Состояние | useState и почему его нельзя менять напрямую | https://ru.react.dev/learn/state-a-components-memory
  - !Списки и ключи | Почему индекс в key ломает список | https://ru.react.dev/learn/rendering-lists
  - !Формы | Управляемые поля и проверка | https://ru.react.dev/learn/reacting-to-input-with-state
- !Эффекты | Когда useEffect нужен, а когда это ошибка | https://ru.react.dev/learn/you-might-not-need-an-effect
- Свои хуки | Вынеси общую логику из компонентов | https://ru.react.dev/learn/reusing-logic-with-custom-hooks
- Данные с сервера | Кэш, повтор запроса, обновление: TanStack Query | https://tanstack.com/query/latest/docs/framework/react/overview
- +Общее состояние | Сначала context, отдельная библиотека только когда больно | https://ru.react.dev/learn/passing-data-deeply-with-context
- ?Vue | Посмотри, если он есть в вакансиях рядом | https://ru.vuejs.org/guide/introduction @vue-js@3TE_iYvbklXK0be-5f2M7
- !Практика: доска задач | Колонки, перетаскивание, фильтры, сохранение
# Стили в проекте | Как не утонуть в CSS | @css-frameworks@XDTD8el6OwuQ55wC-X4iV
- !Tailwind | Утилиты вместо придумывания классов | https://tailwindcss.com/docs/styling-with-utility-classes @tailwind@eghnfG4p7i-EDWfp3CQXC
- CSS Modules | Обычный CSS без пересечения имён | https://vite.dev/guide/features.html#css-modules
- +Дизайн-система | Общие кнопки, поля и отступы. Посмотри, как собран shadcn/ui | https://ui.shadcn.com/docs @design-systems@ap4h4v5Sr4jBH3GwWSH8x
# Next.js | React для настоящих сайтов | @ssr@Cxspmb14_0i1tfw-ZLxEu
- !Страницы и макеты | Маршруты папками, общий каркас | https://nextjs.org/docs/app/getting-started/layouts-and-pages @next-js@zNFYAJaSq0YZXL5Rpx1NX
- !Серверные компоненты | Что выполняется на сервере, а что в браузере | https://nextjs.org/docs/app/getting-started/server-and-client-components
- Данные и кэш | Когда страница обновляется | https://nextjs.org/docs/app/getting-started/fetching-data
- +Готовые страницы | Когда сайту не нужен сервер на каждый запрос | https://nextjs.org/docs/app/guides/static-exports @ssg@n0q32YhWEIAUwbGXexoqV
- !Практика: блог | Список, страница записи, поиск, карточка для соцсетей
# Качество | Чем рабочий проект отличается от учебного
- !Доступность | Клавиатура, контраст, подписи. Пройди свой сайт без мыши | https://web.dev/learn/accessibility?hl=ru @accessibility@e-k6EhoxYG9h0x6vWOrDh
- !Скорость | LCP, INP, CLS: что это и как исправить | https://web.dev/articles/vitals?hl=ru @performance@6d8cjWZ4BuUjwT0seiuzJ
- !Безопасность | XSS, CORS, CSP и почему секретам не место в браузере | https://developer.mozilla.org/ru/docs/Web/Security @web-security@RDWbG3Iui6IPgp0shvXtg
- Тесты | Проверяй то, что видит человек | @testing@igg4_hb3XE3vuvY8ufV-4
  - !Vitest | Быстрые тесты функций | https://vitest.dev/guide/ @vitest@hVQ89f6G0LXEgHIOKHDYq
  - Playwright | Настоящий браузер проходит главный путь | https://playwright.dev/docs/intro @playwright@jramLk8FGuaEH4YpHIyZT
- +Вход пользователей | Сессии, токены, вход через Google | https://nextjs.org/docs/app/guides/authentication @auth-strategies@U5mD5FmVx7VWeKxDpQxB5
# ИИ в работе | Ускоряет, если понимаешь результат | @ai-assisted-coding@ipcNHz8KbfpE57kNP15hP
- !Помощник в редакторе | Проси маленькие куски, читай каждую строку, проси объяснить | https://docs.github.com/ru/copilot/get-started @copilot@HQrxxDxKN8gizvXRU5psW
- +Модель в приложении | Запрос через свой сервер, потоковый ответ | https://ai-sdk.dev/docs/introduction @implementing-ai@MdYPIf_9ezbIp6Dm5Fyme
# Выход к людям | Проект, который можно показать | @deployment@A1ZUy16cVRYqmHxoCtUb0
- !Публикация | Сайт обновляется сам после push | https://vercel.com/docs/getting-started-with-vercel @vercel@kPJ0jZo5AbOzvZgv0zwp0
- Ошибки и счётчики | Узнавай о поломке раньше пользователя | https://docs.sentry.io/platforms/javascript/guides/nextjs/
- ?PWA | Установка на телефон, работа без сети, уведомления | https://web.dev/learn/pwa?hl=ru @pwas@PoM77O2OtxPELxfrW1wtl
- !Практика: свой продукт | Одна настоящая проблема, настоящий адрес и три живых пользователя
- !Портфолио | Два-три проекта: зачем, что сделал сам, что было трудно`;
