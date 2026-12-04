"use client";

import { useState } from "react";
import { request } from "./request";

const BUTTON = "rounded-control px-4 py-3 font-bold transition active:scale-[0.98] disabled:opacity-60";
const CODE = "block rounded-control bg-background/60 px-4 py-3 font-mono text-sm break-all select-all";

export function ShortcutSettings({ url, hasToken }: { url: string; hasToken: boolean }) {
  const [active, setActive] = useState(hasToken);
  const [token, setToken] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function run(action: () => Promise<void>) {
    setPending(true);
    setMessage(null);
    try {
      await action();
    } catch (error) {
      console.error(error);
      setMessage("Не получилось. Проверь сеть и попробуй ещё раз");
    } finally {
      setPending(false);
    }
  }

  const create = () =>
    run(async () => {
      setToken((await request<{ token: string }>("POST", "/api/token")).token);
      setActive(true);
    });

  const revoke = () =>
    run(async () => {
      await request("DELETE", "/api/token");
      setToken(null);
      setActive(false);
    });

  return (
    <section aria-label="Автоотметка сна" className="card flex flex-col gap-4 p-6">
      <h2 className="text-lg font-bold">Автоотметка сна на iPhone</h2>
      <p className="text-muted">
        Телефон сам отметит отбой, когда вечером встанет на зарядку. Вне окна отбоя ничего не
        произойдёт.
      </p>

      {token && (
        <div className="flex flex-col gap-2">
          <p className="text-sm font-semibold text-glow">
            Скопируй сейчас: второй раз токен не покажем
          </p>
          <code className={CODE}>Bearer {token}</code>
        </div>
      )}

      <div className="flex gap-3">
        <button
          type="button"
          disabled={pending}
          onClick={create}
          className={`${BUTTON} flex-1 ${active ? "bg-white/10" : "bg-primary text-background"}`}
        >
          {active ? "Новый токен" : "Создать токен"}
        </button>
        {active && (
          <button
            type="button"
            disabled={pending}
            onClick={revoke}
            className={`${BUTTON} flex-1 bg-white/5 text-danger`}
          >
            Отозвать
          </button>
        )}
      </div>
      {active && !token && (
        <p className="text-sm text-muted">Токен создан. Новый сразу отключит старый.</p>
      )}
      {message && (
        <p role="alert" className="text-sm text-danger">
          {message}
        </p>
      )}

      <details>
        <summary className="cursor-pointer font-bold">Как настроить</summary>
        <ol className="mt-3 flex list-decimal flex-col gap-3 pl-5 text-muted">
          <li>
            В приложении «Команды» создай команду «Me: чекин сна» с действием «Получить содержимое
            URL».
          </li>
          <li>
            Адрес:
            <code className={`${CODE} mt-2 text-foreground`}>{url}</code>
          </li>
          <li>
            Метод — POST. Добавь заголовок <b>Authorization</b>, значение — строка с токеном целиком,
            вместе со словом Bearer.
          </li>
          <li>
            Во вкладке «Автоматизация» добавь «Зарядка» → «Подключено» и выбери «Запускать сразу».
            Действие — запустить эту команду.
          </li>
          <li>
            Вечером в окно отбоя поставь телефон на зарядку и проверь, что здесь появилась отметка.
          </li>
        </ol>
        <p className="mt-3 text-sm text-muted">
          Если заряжаешь телефон и утром, команда в окно подъёма отметит подъём. Чтобы этого не
          было, запускай её от фокуса «Сон», а не от зарядки.
        </p>
      </details>
    </section>
  );
}
