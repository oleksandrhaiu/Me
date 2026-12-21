"use client";

import { t } from "@/lib/i18n";
import { useActionState } from "react";
import { introduce } from "./actions";

export function WelcomeForm({ name }: { name: string }) {
  const [state, action, pending] = useActionState(introduce, null);
  return (
    <form
      action={(data) => {
        data.set("timezone", Intl.DateTimeFormat().resolvedOptions().timeZone);
        action(data);
      }}
      className="flex flex-col gap-4"
    >
      <label className="flex flex-col gap-2 text-sm font-semibold text-muted">
        {t("Как тебя зовут?")}
        <input
          className="field text-base"
          name="name"
          autoComplete="given-name"
          defaultValue={name}
          maxLength={40}
          autoFocus
          required
        />
      </label>
      <p className="text-sm text-muted">
        {t("Имя видят другие. Задачи, сон и очки — только ты, пока не решишь показать.")}
      </p>
      {state && (
        <p role="alert" className="text-sm text-danger">
          {state.error}
        </p>
      )}
      <button type="submit" disabled={pending} className="btn btn-primary py-3">
        {pending ? t("Секунду…") : t("Дальше")}
      </button>
    </form>
  );
}
