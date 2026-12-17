"use client";

import { useActionState, useEffect, useState } from "react";
import { clearDevice } from "@/components/offline/queue";
import { forgetRemote } from "@/components/people/remote";
import { EMAIL_SIGNUP, MIN_PASSWORD } from "@/lib/rules/settings";
import { login, requestReset, signup } from "./actions";
import { GoogleButton } from "./google-button";

const MODES = { login: "Войти", signup: "Создать аккаунт", reset: "Отправить письмо" };
const ACTIONS = { login, signup, reset: requestReset };

export function LoginForm({ note, forget = false }: { note?: string; forget?: boolean }) {
  const [mode, setMode] = useState<keyof typeof MODES>("login");
  const [open, setOpen] = useState(EMAIL_SIGNUP);

  // После удаления аккаунта на устройстве не должно остаться его данных.
  useEffect(() => {
    if (!forget) return;
    forgetRemote();
    void clearDevice();
  }, [forget]);

  return (
    <div className="card flex flex-col gap-5 p-6">
      {note && mode === "login" && <p className="text-sm text-success">{note}</p>}
      <GoogleButton />
      <p className="text-center text-sm text-muted">
        Другим видно только то, чем ты поделишься, и твоё имя с аватаром
      </p>
      <details open={open} onToggle={(event) => setOpen(event.currentTarget.open)}>
        <summary className="text-center text-sm font-semibold text-muted">По почте и паролю</summary>
        <div className="mt-5 flex flex-col gap-5">
          {EMAIL_SIGNUP && (
            <div role="group" aria-label="Вход" className="flex gap-1 rounded-control bg-white/5 p-1">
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
              Не помню пароль
            </button>
          )}
        </div>
      </details>
    </div>
  );
}

function Fields({ mode }: { mode: keyof typeof MODES }) {
  const signingUp = mode === "signup";
  const [state, action, pending] = useActionState(ACTIONS[mode], null);

  if (state?.sent) {
    return (
      <p role="status">
        {signingUp ? "Отправили письмо на " : "Если аккаунт есть, письмо придёт на "}
        <b className="break-words">{state.email}</b>. Открой ссылку из него
        {signingUp ? ", чтобы войти." : " в этом же браузере."}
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
          Имя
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
        Почта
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
          Пароль
          <input
            className="field text-base"
            type="password"
            name="password"
            autoComplete={signingUp ? "new-password" : "current-password"}
            minLength={signingUp ? MIN_PASSWORD : undefined}
            placeholder={signingUp ? `От ${MIN_PASSWORD} символов` : undefined}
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
        {pending ? "Секунду…" : MODES[mode]}
      </button>
    </form>
  );
}
