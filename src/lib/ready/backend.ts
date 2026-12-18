/** Разбор строк — в parseReady (rules/roadmap-import.ts). Тексты свои, чужие материалы только по ссылкам. */
export const BACKEND = `# Основа | Что нужно до первого сервера | @introduction@SiYUdtYMDImRPmV2_XPkH
- !Путь запроса | Клиент, DNS, соединение, сервер, ответ. Нарисуй на бумаге | https://developer.mozilla.org/ru/docs/Learn_web_development/Getting_started/Web_standards/How_the_web_works @how-does-the-internet-work@yCnn-NfSxIybUQ2iTuUGq
- !HTTP | Методы, коды, заголовки, тело. Отправь запросы через curl | https://developer.mozilla.org/ru/docs/Web/HTTP/Guides/Overview @what-is-http@R12sArWVpbIs_PHxBqVaR
- !Терминал и Linux | Файлы, права, процессы, переменные окружения | https://labex.io/linuxjourney
- !Git | Ветки, слияние, отмена | https://git-scm.com/book/ru/v2 @git@_I1E__wCIVrhjMk6IMieE
- GitHub | Pull request и проверка кода | https://docs.github.com/ru/get-started @github@ptD8EVqwFUYr4W5A_tABY
# Язык: Python | Один язык до уверенного уровня. Другой можно вписать вместо него | @pick-a-backend-language@2f0ZO6GJElfZ2Eis28Hzg
- !Синтаксис и типы | Списки, словари, функции, исключения | https://docs.python.org/3/tutorial/index.html @python@J_sVHsD72Yzyqb9KCIvAY
- !Окружение и пакеты | uv ставит Python и зависимости одной командой | https://docs.astral.sh/uv/
- !Аннотации типов | Редактор находит ошибки раньше запуска | https://docs.python.org/3/library/typing.html
- Классы и dataclass | Когда объект удобнее словаря | https://docs.python.org/3/library/dataclasses.html
- Асинхронность | async и await: когда они помогают, а когда мешают | https://docs.python.org/3/library/asyncio.html
- *Практика: утилита в терминале | Разбирает файл расходов и показывает итоги по месяцам
# API | Договор между сервером и клиентом | @learn-about-apis@EwvLPSI6AlZ4TnNIJTZA4
- !Первый сервер | Маршруты, параметры, ответы | https://fastapi.tiangolo.com/ru/tutorial/
- !REST | Ресурсы, методы, правильные коды ошибок | https://developer.mozilla.org/en-US/docs/Glossary/REST @rest@lfNFDZZNdrB0lbEaMtU71
- !Проверка входа | Никогда не верь тому, что прислал клиент. Pydantic | https://docs.pydantic.dev/latest/concepts/models/
- Документация | OpenAPI собирается сам, держи его понятным | https://swagger.io/docs/specification/v3_0/about/ @open-api-specs@9cD5ag1L0GqHx4_zxc5JX
- +Страницы, фильтры, версии | Как не сломать старых клиентов | https://fastapi.tiangolo.com/ru/tutorial/query-params/
- ?GraphQL | Клиент сам выбирает поля | https://graphql.org/learn/ @graphql@zp3bq38tMnutT2N0tktOW
- ?gRPC | Быстрые вызовы между сервисами | https://grpc.io/docs/what-is-grpc/introduction/ @grpc@J-TOE2lT4At1mSdNoxPS1
- *Практика: API заметок | Создать, прочитать, изменить, удалить. Данные пока в памяти
# База данных | Самая долгая жизнь у данных, а не у кода | @relational-databases@r45b461NxLN6wBODJ5CNP
- !SQL | Пиши запросы руками
  - !SELECT, WHERE, ORDER BY | Пройди все уроки подряд | https://sqlbolt.com/
  - !JOIN | Как связать таблицы и не размножить строки | https://www.postgresql.org/docs/current/tutorial-join.html
  - !GROUP BY | Итоги и подсчёты | https://www.postgresql.org/docs/current/tutorial-agg.html
- !PostgreSQL | Выбор по умолчанию для нового проекта | https://www.postgresql.org/docs/current/tutorial.html @postgresql@FihTrMO56kj9jT8O_pO2T
- !Схема | Ключи, связи, ограничения, нормальные формы | https://www.postgresql.org/docs/current/ddl-constraints.html @normalization@Ge2SnKBrQQrU-oGLz6TmT
- !Транзакции | Всё или ничего, уровни изоляции | https://www.postgresql.org/docs/current/tutorial-transactions.html @transactions@rq_y_OBMD9AH_4aoecvAi
- !Индексы | Прочитай план через EXPLAIN до и после | https://use-the-index-luke.com/ @database-indexes@y-xkHFE9YzhNIX3EiWspL
- !Миграции | Схема меняется кодом, а не руками | https://alembic.sqlalchemy.org/en/latest/tutorial.html @migrations@MOLAXgs0CMCT7o84L0EaK
- ORM и лишние запросы | SQLAlchemy и ловушка N+1 | https://docs.sqlalchemy.org/en/20/orm/quickstart.html @orms@Z7jp_Juj5PffSxV7UZcBb
- *Практика: заметки в базе | Перенеси API на PostgreSQL, добавь теги и поиск
# Вход и права | Кто это и что ему можно | @authentication@PY9G7KQy8bF6eIdr1ydHf
- !Пароли | Только медленный хеш с солью: argon2 или bcrypt | https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html @bcrypt@dlG1bVkDmjI3PEGpkm1xH
- !Сессии и cookie | HttpOnly, Secure, SameSite | https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html @cookie-based-auth@ffzsh8_5yRq85trFt9Xhk
- JWT | Где удобен и почему его трудно отозвать | https://jwt.io/introduction @jwt@UxS_mzVUjLigEwKrXnEeB
- OAuth | Вход через Google без чужих паролей | https://www.oauth.com/ @oauth@vp-muizdICcmU0gN8zmkS
- !Права доступа | Проверяй на сервере в каждом запросе, чья это запись | https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html
- *Практика: аккаунты | Регистрация, вход, и каждый видит только свои заметки
# Безопасность | Думай как тот, кто ломает | @web-security@RBrIP5KbVQ2F0ly7kMfTo
- !OWASP Top 10 | Десять самых частых дыр | https://owasp.org/projects/top-ten @owasp-risks@AAgciyxuDvS2B_c6FRMvT
- !SQL-инъекции | Только параметры, никогда не склеивай строки | https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html
- !HTTPS | Что шифруется и кто выдаёт сертификат | https://letsencrypt.org/ru/how-it-works/ @https@x-WBJjBd8u93ym5gtxGsR
- CORS | Кого защищает и почему не заменяет права | https://developer.mozilla.org/ru/docs/Web/HTTP/Guides/CORS @cors@LU6WUbkWKbPM1rb2_gEqa
- !Секреты | Переменные окружения, ничего в репозитории | https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html
- Ограничение запросов | От перебора паролей и случайной лавины | https://cheatsheetseries.owasp.org/cheatsheets/Denial_of_Service_Cheat_Sheet.html @throttling@qAu-Y4KI2Z_y-EqiG86cR
# Тесты | Спокойно менять код | @testing@STQQbPa7PE3gbjMdL6P-t
- !Модульные | Правила и расчёты, pytest | https://docs.pytest.org/en/stable/getting-started.html @unit-testing@3OYm6b9f6WOrKi4KTOZYK
- !Интеграционные | API вместе с настоящей базой | https://fastapi.tiangolo.com/ru/tutorial/testing/ @integration-testing@381Kw1IMRv7CJp-Uf--qd
- +Нагрузка | Сколько запросов выдержит сервер | https://grafana.com/docs/k6/latest/ @profiling-performance@SYXJhanu0lFmGj2m2XXhS
- *Практика: проверка прав | Тест, который доказывает, что чужую заметку не открыть
# Запуск | Работает не только у тебя | @learn-about-web-servers@fekyMpEnaGqjh1Cu4Nyc4
- !Docker | Образ, контейнер, compose с базой | https://docs.docker.com/get-started/introduction/
- Nginx | Прокси, статика, сертификаты | https://nginx.org/ru/docs/beginners_guide.html @nginx@z5AdThp9ByulmM9uekgm-
- !CI/CD | Тесты на каждый push, выкладка после них | https://docs.github.com/ru/actions/get-started/quickstart @ci-cd@mGfD7HfuP184lFkXZzGjG
- !Двенадцать факторов | Короткие правила хорошего сервиса | https://12factor.net/ru/ @twelve-factor-apps@8DmabQJXlrT__COZrDVTV
- *Практика: живой адрес | Сервис в интернете, обновляется сам, база с копиями
# Скорость | Сначала измерь | @caching@uPjCrDGA2MHylWXbZvMBM
- !Кэш HTTP | Cache-Control и ETag, самый дешёвый кэш | https://developer.mozilla.org/ru/docs/Web/HTTP/Guides/Caching @http-caching@KWTbEVX_WxS8jmSaAX3Fe
- !Redis | Кэш, счётчики, срок жизни ключа | https://redis.io/docs/latest/develop/get-started/ @redis@g8GjkJAhvnSxXTZks0V1g
- !Фоновые задачи | Письма и отчёты не в запросе. Очередь и повтор | https://docs.celeryq.dev/en/stable/getting-started/first-steps-with-celery.html
- +Брокеры сообщений | RabbitMQ и Kafka: чем отличаются | https://www.rabbitmq.com/tutorials @message-brokers@nJ5FpFgGCRaALcWmAKBKT
- +Живые обновления | WebSocket и Server-Sent Events | https://developer.mozilla.org/ru/docs/Web/API/Server-sent_events/Using_server-sent_events @real-time-data@5XGvep2qoti31bsyqNzrU
# Наблюдение | Узнать о поломке первым | @observability@Z01E67D6KjrShvQCHjGR7
- !Логи | Структура, уровни, номер запроса. Без паролей и личных данных | https://docs.python.org/3/howto/logging.html
- Метрики | Сколько запросов, ошибок и как долго | https://prometheus.io/docs/introduction/overview/ @monitoring@QvMEEsXh0-rzn5hDGcmEv
- +Трассировка | Где именно запрос провёл время | https://opentelemetry.io/docs/what-is-opentelemetry/ @telemetry@neVRtPjIHP_VG7lHwfah0
- !Ошибки | Уведомление с местом в коде | https://docs.sentry.io/platforms/python/
# Архитектура | Решения, которые дорого менять | @architectural-patterns@tHiUpG9LN35E5RaHddMv5
- !Монолит по модулям | Начинай с него почти всегда | https://martinfowler.com/bliki/MonolithFirst.html @monolith@Ke522R-4k6TDeiDRyZbbU
- +Микросервисы | Какую цену за них платят | https://martinfowler.com/articles/microservices.html @microservices@K55h3aqOGe6-hgVhiFisT
- +Рост базы | Реплики, разделение, теорема CAP | https://www.postgresql.org/docs/current/high-availability.html @scaling-databases@95d9itpUZ4s9roZN8kG9x
- +Отказы | Таймаут, повтор с паузой, предохранитель | https://learn.microsoft.com/en-us/azure/architecture/patterns/circuit-breaker @circuit-breaker@spkiQTPvXY4qrhhVUkoPV
- ?Нереляционные базы | Когда подойдёт MongoDB, а когда нет | https://www.mongodb.com/docs/manual/ @nosql-databases@F8frGuv1dunOdcVJ_IiGs
- ?Поиск по тексту | Сначала возможности PostgreSQL, потом Elasticsearch | https://www.postgresql.org/docs/current/textsearch-intro.html @search-engines@gKTSe9yQFVbPVlLzWB0hC
# ИИ на сервере | Модель как ещё одна внешняя служба | @ai-assisted-coding@fA3yi9puMbTFmbPpo6OjN
- !Вызов модели | Ключ на сервере, таймаут, предел расходов | https://platform.claude.com/docs/en/get-started @anthropic@Lw2nR7x8PYgq1P5CxPAxi
- Ответ по схеме | Модель возвращает данные, а не текст | https://json-schema.org/learn/getting-started-step-by-step @structured-outputs@GMxPmyatxYmIPRFHfRAnr
- +Поиск по смыслу | Эмбеддинги и pgvector | https://github.com/pgvector/pgvector @embeddings@Ofv__kXuBk-Vv2jVhaFss
- *Практика: свой сервис | Вход, база, фоновая задача, тесты, живой адрес и описание в README`;
