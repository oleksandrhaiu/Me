"use client";

import { useActionState } from "react";
import { changePassword, saveName, type FormState } from "@/app/(app)/settings/actions";
import { LogoutButton } from "@/components/settings/logout-button";
import { Avatar } from "./avatar";

function Result({ state, saved }: { state: FormState; saved: string }) {
  if (!state) return null;
  return (
    <p role="status" className={`text-sm ${state.error ? "text-danger" : "text-success"}`}>
      {state.error ?? saved}
    </p>
  );
}

export function Profile({ name, email }: { name: string; email: string }) {
  const [nameState, submitName, savingName] = useActionState(saveName, null);
  const [passwordState, submitPassword, savingPassword] = useActionState(changePassword, null);

  return (
    <section aria-label="Профиль" className="card flex flex-col gap-5 p-6">
      <div className="flex items-center gap-4">
        <Avatar letter={name || email} className="size-14 text-2xl" />
        <div className="min-w-0">
          <p className="truncate text-lg font-bold">{name || "Без имени"}</p>
          <p className="truncate text-sm text-muted">{email}</p>
        </div>
      </div>
      <form action={submitName} className="flex flex-col gap-2">
        <div className="flex gap-2">
          <input
            // После сохранения поле берёт новое имя.
            key={name}
            name="name"
            aria-label="Имя"
            placeholder="Имя"
            defaultValue={name}
            maxLength={40}
            autoComplete="given-name"
            className="field"
          />
          <button type="submit" disabled={savingName} className="btn shrink-0">
            Сохранить
          </button>
        </div>
        <Result state={nameState} saved="Сохранено" />
      </form>
      <details>
        <summary className="font-bold">Сменить пароль</summary>
        <form action={submitPassword} className="mt-3 flex flex-col gap-3">
          <input
            type="password"
            name="current"
            aria-label="Текущий пароль"
            placeholder="Текущий пароль"
            autoComplete="current-password"
            required
            className="field"
          />
          <input
            type="password"
            name="password"
            aria-label="Новый пароль"
            placeholder="Новый, от 8 символов"
            autoComplete="new-password"
            minLength={8}
            required
            className="field"
          />
          <Result state={passwordState} saved="Пароль изменён. На других устройствах нужно войти заново" />
          <button type="submit" disabled={savingPassword} className="btn">
            {savingPassword ? "Меняем…" : "Сменить"}
          </button>
        </form>
      </details>
      <LogoutButton />
    </section>
  );
}
