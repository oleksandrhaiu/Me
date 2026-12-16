"use client";

import { useActionState } from "react";
import { MIN_PASSWORD } from "@/lib/rules/settings";
import { resetPassword } from "./actions";

export function ResetForm() {
  const [state, action, pending] = useActionState(resetPassword, null);
  return (
    <form action={action} className="card flex flex-col gap-4 p-6">
      <label className="flex flex-col gap-2 text-sm font-semibold text-muted">
        Новый пароль
        <input
          className="field text-base"
          type="password"
          name="password"
          autoComplete="new-password"
          minLength={MIN_PASSWORD}
          placeholder={`От ${MIN_PASSWORD} символов`}
          autoFocus
          required
        />
      </label>
      {state?.error && (
        <p role="alert" className="text-sm text-danger">
          {state.error}
        </p>
      )}
      <button type="submit" disabled={pending} className="btn btn-primary py-3">
        {pending ? "Сохраняем…" : "Сохранить и войти"}
      </button>
    </form>
  );
}
