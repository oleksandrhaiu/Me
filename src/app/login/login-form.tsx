"use client";

import { t } from "@/lib/i18n";
import { useActionState, useEffect, useState } from "react";
import { clearDevice } from "@/components/offline/queue";
import { forgetRemote } from "@/components/people/remote";
import { useInstalled } from "@/components/use-installed";
import { EMAIL_SIGNUP, MIN_PASSWORD } from "@/lib/rules/settings";
import { login, requestReset, signup } from "./actions";
import { GoogleButton } from "./google-button";

const MODES = {
  get login() {
    return t("Войти");
  },
  get signup() {
    return t("Создать аккаунт");
  },
  get reset() {
    return t("Отправить письмо");
  },
};
const ACTIONS = { login, signup, reset: requestReset };

interface LoginFormProps {
  note?: string;
  forget?: boolean;
  /** Открыли /login?password: вход для старых аккаунтов с паролем и для демо. */
  password?: boolean;
}

export function LoginForm({ note, forget = false, password = false }: LoginFormProps) {
  const [mode, setMode] = useState<keyof typeof MODES>("login");
  const [open, setOpen] = useState(EMAIL_SIGNUP || password);
  // С иконки на iPhone адрес не набрать: /login?password там не открыть, поэтому вход по паролю виден сразу.
  const installed = useInstalled();

  // После удаления аккаунта на устройстве не должно остаться его данных.
  useEffect(() => {
    if (!forget) return;
    forgetRemote();
    void clearDevice();
  }, [forget]);

  return (
    <div className="flex flex-col gap-5">
      {note && mode === "login" && <p className="text-sm text-done">{note}</p>}
      <GoogleButton />
      <p className="text-center text-sm text-muted">
        {t("Другим видно только то, чем ты поделишься, и твоё имя с аватаром")}
      </p>
      {(EMAIL_SIGNUP || password || installed) && (
        <details open={open} onToggle={(event) => setOpen(event.currentTarget.open)}>
          <summary className="group-title fold justify-center">{t("По почте и паролю")}</summary>
          <div className="mt-5 flex flex-col gap-5">
            {EMAIL_SIGNUP && (
              <div
                role="group"
                aria-label={t("Вход")}
                className="flex gap-1 rounded-control bg-foreground/5 p-1"
              >
                {(["login", "signup"] as const).map((option) => (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={mode === option}
                    onClick={() => setMode(option)}
                    className="flex-1 rounded-lg py-2 text-sm font-bold text-muted transition-colors aria-pressed:bg-primary/25 aria-pressed:text-foreground"
                  >
                    {MODES[option]}
                  </button>
                ))}
              </div>
            )}
            <Fields key={mode} mode={mode} />
            {EMAIL_SIGNUP && mode === "login" && (
              <button
                type="button"
                onClick={() => setMode("reset")}
                className="self-center rounded-lg px-3 py-1 text-sm font-semibold text-muted transition-colors hover:text-foreground"
              >
                {t("Не помню пароль")}
              </button>
            )}
          </div>
        </details>
      )}
    </div>
  );
}

function Fields({ mode }: { mode: keyof typeof MODES }) {
  const signingUp = mode === "signup";
  const [state, action, pending] = useActionState(ACTIONS[mode], null);

  if (state?.sent) {
    return (
      <p role="status">
        {signingUp ? t("Отправили письмо на ") : t("Если аккаунт есть, письмо придёт на ")}
        <b className="break-words">{state.email}</b>
        {t(
          ". Открой ссылку из него{0}",
          signingUp ? t(", чтобы войти.") : t(" в этом же браузере."),
        )}
      </p>
    );
  }
  return (
    <form
      action={(data) => {
        data.set("timezone", Intl.DateTimeFormat().resolvedOptions().timeZone);
        action(data);
      }}
      className="flex flex-col gap-4"
    >
      {signingUp && (
        <label className="flex flex-col gap-2 text-sm font-semibold text-muted">
          {t("Имя")}
          <input
            className="field text-base"
            name="name"
            autoComplete="given-name"
            maxLength={40}
            defaultValue={state?.name}
            required
          />
        </label>
      )}
      <label className="flex flex-col gap-2 text-sm font-semibold text-muted">
        {t("Почта")}
        <input
          className="field text-base"
          type="email"
          name="email"
          autoComplete="email"
          defaultValue={state?.email}
          required
        />
      </label>
      {mode !== "reset" && (
        <label className="flex flex-col gap-2 text-sm font-semibold text-muted">
          {t("Пароль")}
          <input
            className="field text-base"
            type="password"
            name="password"
            autoComplete={signingUp ? "new-password" : "current-password"}
            minLength={signingUp ? MIN_PASSWORD : undefined}
            placeholder={signingUp ? t("От {0} символов", MIN_PASSWORD) : undefined}
            required
          />
        </label>
      )}
      {state?.error && (
        <p role="alert" className="text-sm text-danger">
          {state.error}
        </p>
      )}
      <button type="submit" disabled={pending} className="btn btn-primary py-3">
        {pending ? t("Секунду…") : MODES[mode]}
      </button>
    </form>
  );
}
