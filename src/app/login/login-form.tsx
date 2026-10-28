"use client";

import { useActionState } from "react";
import { login } from "./actions";

const INPUT =
  "w-full rounded-control border border-white/10 bg-background/60 px-4 py-3 text-base outline-none focus-visible:border-primary";

export function LoginForm() {
  const [state, action, pending] = useActionState(login, null);

  return (
    <form action={action} className="card flex flex-col gap-4 p-6">
      <label className="flex flex-col gap-2 text-sm font-semibold text-muted">
        Почта
        <input
          className={`${INPUT} text-foreground`}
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
          className={`${INPUT} text-foreground`}
          type="password"
          name="password"
          autoComplete="current-password"
          required
        />
      </label>
      {state && (
        <p role="alert" className="text-sm text-danger">
          {state.error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="rounded-control bg-primary px-4 py-3 font-bold text-background transition active:scale-[0.98] disabled:opacity-60"
      >
        {pending ? "Входим…" : "Войти"}
      </button>
    </form>
  );
}
