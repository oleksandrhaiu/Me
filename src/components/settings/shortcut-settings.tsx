"use client";

import { t } from "@/lib/i18n";
import { useState } from "react";
import { request } from "./request";

const BUTTON = "btn px-6";
const CODE =
  "block rounded-control bg-background/60 px-4 py-3 font-mono text-sm break-all select-all";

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
      setMessage(t("Не получилось. Проверь сеть и попробуй ещё раз"));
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
    <details className="mt-1">
      <summary className="fold min-h-9 w-fit text-sm font-bold text-muted transition-colors hover:text-foreground pointer-coarse:min-h-11">
        {t("Автоотметка сна на iPhone")}
      </summary>
      <div className="mt-1 mb-3 flex flex-col gap-3">
        <p className="text-sm text-muted">
          {t(
            "Телефон сам отметит отбой, когда вечером встанет на зарядку. Вне окон сна ничего не произойдёт.",
          )}
        </p>

        {token && (
          <div className="flex flex-col gap-2">
            <p className="text-sm font-semibold text-glow">
              {t("Скопируй сейчас: второй раз токен не покажем")}
            </p>
            <code className={CODE}>Bearer {token}</code>
          </div>
        )}

        <div className="flex gap-3">
          <button
            type="button"
            disabled={pending}
            onClick={create}
            className={`${BUTTON} ${active ? "" : "btn-primary"}`}
          >
            {active ? t("Новый токен") : t("Создать токен")}
          </button>
          {active && (
            <button
              type="button"
              disabled={pending}
              onClick={revoke}
              className={`${BUTTON} text-danger`}
            >
              {t("Отозвать")}
            </button>
          )}
        </div>
        {active && !token && (
          <p className="text-sm text-muted">{t("Токен создан. Новый сразу отключит старый.")}</p>
        )}
        {message && (
          <p role="alert" className="text-sm text-danger">
            {message}
          </p>
        )}

        <details>
          <summary className="fold text-sm font-bold">{t("Как настроить")}</summary>
          <ol className="mt-3 flex list-decimal flex-col gap-3 pl-5 text-sm text-muted">
            <li>
              {t(
                "В приложении «Команды» создай команду «Gloria: чекин сна» с действием «Получить содержимое URL».",
              )}
            </li>
            <li>
              {t("Адрес:")}
              <code className={`${CODE} mt-2 text-foreground`}>{url}</code>
            </li>
            <li>
              {t("Метод — POST. Добавь заголовок")} <b>Authorization</b>
              {t(", значение — строка с токеном целиком, вместе со словом Bearer.")}
            </li>
            <li>
              {t(
                "Во вкладке «Автоматизация» добавь «Зарядка» → «Подключено» и выбери «Запускать сразу». Действие — запустить эту команду.",
              )}
            </li>
            <li>
              {t(
                "Вечером в окно отбоя поставь телефон на зарядку и проверь, что здесь появилась отметка.",
              )}
            </li>
          </ol>
          <p className="mt-3 text-sm text-muted">
            {t(
              "Если заряжаешь телефон и утром, команда в окно подъёма отметит подъём. Чтобы этого не было, запускай её от фокуса «Сон», а не от зарядки.",
            )}
          </p>
        </details>
      </div>
    </details>
  );
}
