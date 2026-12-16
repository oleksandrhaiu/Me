"use client";

import { useActionState, useState } from "react";
import { MIN_PASSWORD } from "@/lib/rules/settings";
import { login, signup } from "./actions";

const MODES = { login: "Войти", signup: "Создать аккаунт" };

export function LoginForm({ note }: { note?: string }) {
  const [mode, setMode] = useState<keyof typeof MODES>("login");
  return (
    <div className="card flex flex-col gap-5 p-6">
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
      {note && <p className="text-sm text-success">{note}</p>}
      <Fields key={mode} mode={mode} />
    </div>
  );
}

function Fields({ mode }: { mode: keyof typeof MODES }) {
  const signingUp = mode === "signup";
  const [state, action, pending] = useActionState(signingUp ? signup : login, null);

  if (state?.sent) {
    return (
      <p role="status">
        Отправили письмо на <b className="break-words">{state.email}</b>. Открой ссылку из него, чтобы
        войти.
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
      {state?.error && (
        <p role="alert" className="text-sm text-danger">
          {state.error}
        </p>
      )}
      <button type="submit" disabled={pending} className="btn btn-primary py-3">
        {pending ? "Секунду…" : MODES[mode]}
      </button>
      {signingUp && (
        <p className="text-sm text-muted">
          Другим видны только имя, аватар и пара слов о себе. Остальное — если поделишься.
        </p>
      )}
    </form>
  );
}
